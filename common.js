const globalScope = typeof globalThis !== "undefined" ? globalThis : window;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
const PAYLOAD_STORAGE_PREFIX = globalScope.PAYLOAD_STORAGE_PREFIX || "panqr_payload:";
const PAYLOAD_SCHEMA_VERSION = 1;
const PAYLOAD_TYPE_SURL = "s";
const PAYLOAD_TYPE_ORIGINAL = "o";
const DEFAULT_PAYLOAD_DOMAIN = "pan.baidu.com";
const PAYLOAD_FLAG_PLAIN = "0";
const PAYLOAD_FLAG_ENCRYPTED = "1";
const AES_IV_LENGTH = 12;
globalScope.PAYLOAD_STORAGE_PREFIX = PAYLOAD_STORAGE_PREFIX;

//生成网盘地址
function panUrl(surl, pwd, domain = "pan.baidu.com"){
	const url = new URL(surl, `https://${domain}/s/`);
	if (pwd) url.searchParams.set("pwd", pwd);
	return url;
}

async function encodePayloadForUrl(payload, password = "") {
	if (!payload) return "";
	try {
		const serialized = JSON.stringify(compactPayload(payload));
		const bytes = textEncoder.encode(serialized);
		const shouldEncrypt = !!password;
		const bodyBytes = shouldEncrypt ? await encryptPayloadBytes(bytes, password) : bytes;
		return `${shouldEncrypt ? PAYLOAD_FLAG_ENCRYPTED : PAYLOAD_FLAG_PLAIN}${base64UrlEncode(bodyBytes)}`;
	} catch (error) {
		console.error("编码 payload 失败", error);
		return "";
	}
}

async function decodePayloadFromUrl(encoded, passwordResolver) {
	if (!encoded) return null;
	try {
		const { isEncrypted, body } = normalizeEncodedPayload(encoded);
		const bytes = base64UrlDecode(body);
		const payloadBytes = isEncrypted ? await decryptPayloadBytes(bytes, passwordResolver) : bytes;
		const serialized = textDecoder.decode(payloadBytes);
		return expandCompactPayload(JSON.parse(serialized));
	} catch (error) {
		console.error("解析二维码 payload 失败", error);
		return null;
	}
}

function compactPayload(payload) {
	const normalizedType = payload?.type === "original" ? PAYLOAD_TYPE_ORIGINAL : PAYLOAD_TYPE_SURL;
	const base = { v: PAYLOAD_SCHEMA_VERSION, t: normalizedType };
	if (normalizedType === PAYLOAD_TYPE_ORIGINAL) {
		base.x = payload?.text ?? "";
		return base;
	}
	base.s = payload?.surl ?? "";
	if (payload?.pwd) {
		base.p = payload.pwd;
	}
	const domain = payload?.domain && payload.domain !== DEFAULT_PAYLOAD_DOMAIN ? payload.domain : "";
	if (domain) {
		base.d = domain;
	}
	return base;
}

function expandCompactPayload(compact) {
	if (!compact) return null;
	const type = compact.t || compact.type;
	if (type === PAYLOAD_TYPE_ORIGINAL || type === "original") {
		return {
			type: "original",
			text: compact.x ?? compact.text ?? "",
		};
	}
	if (type === PAYLOAD_TYPE_SURL || type === "surl") {
		const surl = compact.s ?? compact.surl ?? "";
		if (!surl) {
			return null;
		}
		return {
			type: "surl",
			surl,
			pwd: compact.p ?? compact.pwd ?? "",
			domain: compact.d ?? compact.domain ?? DEFAULT_PAYLOAD_DOMAIN,
		};
	}
	return null;
}

function base64UrlEncode(bytes) {
	let binary = "";
	bytes.forEach((byte) => {
		binary += String.fromCharCode(byte);
	});
	const base64 = globalScope.btoa(binary);
	return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(encoded) {
	const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
	const padLength = (4 - (base64.length % 4)) % 4;
	const padded = base64 + "=".repeat(padLength);
	const binary = globalScope.atob(padded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}

function normalizeEncodedPayload(encoded) {
	const flag = encoded?.[0];
	if (flag === PAYLOAD_FLAG_PLAIN || flag === PAYLOAD_FLAG_ENCRYPTED) {
		return {
			isEncrypted: flag === PAYLOAD_FLAG_ENCRYPTED,
			body: encoded.slice(1),
		};
	}
	// 兼容旧版本（没有标记位）——默认为明文
	return { isEncrypted: false, body: encoded };
}

async function encryptPayloadBytes(bytes, password) {
	const key = await importPasswordKey(password);
	const iv = crypto.getRandomValues(new Uint8Array(AES_IV_LENGTH));
	const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes));
	const combined = new Uint8Array(iv.length + ciphertext.length);
	combined.set(iv, 0);
	combined.set(ciphertext, iv.length);
	return combined;
}

async function decryptPayloadBytes(bytes, passwordResolver) {
	if (!(bytes?.length > AES_IV_LENGTH)) {
		throw new Error("加密数据格式不正确");
	}
	const password = typeof passwordResolver === "function" ? await passwordResolver() : passwordResolver;
	if (!password) {
		throw new Error("缺少混淆密码，无法解密数据");
	}
	const key = await importPasswordKey(password);
	const iv = bytes.slice(0, AES_IV_LENGTH);
	const ciphertext = bytes.slice(AES_IV_LENGTH);
	const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
	return new Uint8Array(plaintext);
}

async function importPasswordKey(password) {
	const passBytes = textEncoder.encode(password);
	const digest = await crypto.subtle.digest("SHA-256", passBytes);
	return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
