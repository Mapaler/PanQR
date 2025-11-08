const globalScope = typeof globalThis !== "undefined" ? globalThis : window;
const textEncoder = new TextEncoder();
const PAYLOAD_STORAGE_PREFIX = globalScope.PAYLOAD_STORAGE_PREFIX || "panqr_payload:";
globalScope.PAYLOAD_STORAGE_PREFIX = PAYLOAD_STORAGE_PREFIX;

async function hashToUrlSafe(text, password = "") {
	if (!text) return "";
	const salted = password ? `${password}:${text}` : text;
	const data = textEncoder.encode(salted);
	const digest = await crypto.subtle.digest("SHA-256", data);
	return new Uint8Array(digest).toBase64({ alphabet: "base64url", omitPadding: true });
}

//生成网盘地址
function panUrl(surl, pwd, domain = "pan.baidu.com"){
	const url = new URL(surl, `https://${domain}/s/`);
	if (pwd) url.searchParams.set("pwd", pwd);
	return url;
}
