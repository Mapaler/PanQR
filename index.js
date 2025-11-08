const className_displayNone = "display-none";
const RANDOM_PASS_LENGTH = 8;
const DEFAULT_DOMAIN = "pan.baidu.com";

function main() {
	const form = document.getElementById("form_input");
	const xpass = document.getElementById("xpass");
	const svglink = document.getElementById("svglink");
	const svglinkIframe = document.getElementById("svglink_iframe");
	const svgimg = document.getElementById("svgimg");
	const panlink = document.getElementById("panlink");
	const paste = document.getElementById("paste");
	const domainInput = document.getElementById("domain");
	const surlInput = document.getElementById("surl");
	const pwdInput = document.getElementById("pwd");
	const pasteGenerateBtn = document.getElementById("paste_generate_btn");

	const storageModeFieldsets = [
		document.getElementById("storage_mode_surl"),
		document.getElementById("storage_mode_original"),
	];

	const setRandomPassword = () => {
		xpass.value = generateRandomPassword(RANDOM_PASS_LENGTH);
	};

	const updatePreview = async () => {
		try {
			const data = new FormData(form);
			const storageMode = data.get("storage_mode");
			storageModeFieldsets.forEach((field) => {
				const disable = field.id !== `storage_mode_${storageMode}`;
				field.classList.toggle(className_displayNone, disable);
			});

			const xpassValue = data.get("xpass")?.trim();
			let svgUrl = null;

			if (storageMode === "original") {
				const originalText = data.get("original_text")?.trim();
				svgUrl = await generateSvgUrl(originalText, xpassValue);
				panlink.textContent = "";
			} else {
				const surl = data.get("surl")?.trim();
				const pwd = data.get("pwd")?.trim();
				const domain = data.get("domain")?.trim() || DEFAULT_DOMAIN;
				const panurl = surl ? panUrl(surl, pwd, domain) : null;
				panlink.textContent = panurl ? panurl.toString() : "";
				svgUrl = await generateSvgUrl({ surl, pwd, domain }, xpassValue);
			}

			if (svgUrl) {
				const linkWithoutPwd = svgUrl.toString();
				const linkWithPwd = buildLinkWithPassword(linkWithoutPwd, xpassValue);
				const iframeSnippet = buildIframeSnippet(linkWithPwd);
				svglink.textContent = linkWithPwd;
				svglinkIframe.textContent = iframeSnippet;
				svgimg.src = linkWithPwd;
			}
		} catch (error) {
			console.error("生成预览失败", error);
		}
	};

	const copyOutput = async (outputElement) => {
		try {
			await navigator.clipboard.writeText(outputElement.textContent);
			console.log("文本已复制到剪贴板");
		} catch (err) {
			console.error("复制失败:", err);
		}
	};

	const parseAndFillPanFields = (text) => {
		const result = parsePanLink(text);
		if (!result) return false;
		if (result.domain) domainInput.value = result.domain;
		if (result.surl) surlInput.value = result.surl;
		if (result.pwd) pwdInput.value = result.pwd;
		return true;
	};

	const handleIncomingLink = async (text, { randomizePassword = false } = {}) => {
		if (!text) return false;
		paste.value = text.trim();
		if (randomizePassword) setRandomPassword();
		const parsed = parseAndFillPanFields(text);
		await updatePreview();
		return parsed;
	};

	setRandomPassword();
	updatePreview();

	const bindAsyncUpdate = () => updatePreview();

	form.addEventListener("change", bindAsyncUpdate);
	form.addEventListener("input", bindAsyncUpdate);
	svglink.addEventListener("click", () => copyOutput(svglink));
	svglinkIframe.addEventListener("click", () => copyOutput(svglinkIframe));

	paste.addEventListener("input", (event) => {
		parseAndFillPanFields(event.target.value);
	});

	paste.addEventListener("paste", (event) => {
		const pasted = event.clipboardData?.getData("text");
		if (!pasted) return;
		event.preventDefault();
		handleIncomingLink(pasted, { randomizePassword: true }).catch((err) => console.error("处理粘贴内容失败", err));
	});

	pasteGenerateBtn?.addEventListener("click", async () => {
		try {
			const text = await navigator.clipboard.readText();
			if (!text) {
				console.warn("剪贴板为空，无法自动生成");
				return;
			}
			await handleIncomingLink(text, { randomizePassword: true });
		} catch (error) {
			console.error("读取剪贴板失败", error);
		}
	});
}

// 网盘链接解析函数
function parsePanLink(text) {
	if (!text) return null;

	const urlObj = {
		domain: null,
		surl: null,
		pwd: null,
	};

	const urlMatch = text.match(/https?:\/\/(?<domain>[^/\s]+)\/s\/(?<surl>[a-zA-Z0-9_-]+)(?:[?&#](?:share_pwd|pwd)=(?<pwd>[a-zA-Z0-9]+))?/i);
	if (urlMatch?.groups) {
		Object.assign(urlObj, urlMatch.groups);
	}

	//提取码
	if (!urlObj.pwd) {
		const pwdMatch = text.match(/提取码(?:：|:)\s*(?<pwd>[a-zA-Z0-9]{4})/i);
		if (pwdMatch?.groups) {
			urlObj.pwd = pwdMatch.groups.pwd;
		}
	}

	return urlObj.domain || urlObj.surl || urlObj.pwd ? urlObj : null;
}

async function generateSvgUrl(data, xpass) {
	const url = new URL("qr.svg", location);
	const payload = buildPayload(data);
	if (!payload) return null;
	const encodedPayload = await encodePayloadForUrl(payload, xpass);
	if (encodedPayload) {
		url.searchParams.set("d", encodedPayload);
	}
	return url;
}

function buildLinkWithPassword(baseHref, password) {
	if (!password) return baseHref;
	const url = new URL(baseHref, location);
	url.searchParams.set("pwd", password);
	return url.toString();
}

function buildIframeSnippet(src) {
	if (!src) return "";
	return `<iframe src="${src}"></iframe>`;
}

function generateRandomPassword(length = RANDOM_PASS_LENGTH) {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
	const randomValues = (crypto?.getRandomValues?.(new Uint32Array(length)) ?? Array.from({ length }, () => Math.floor(Math.random() * charset.length)));
	let result = "";
	for (let i = 0; i < length; i++) {
		result += charset[randomValues[i] % charset.length];
	}
	return result;
}

window.onload = main;

function buildPayload(data) {
	if (typeof data === "string") {
		const trimmed = data?.trim();
		if (!trimmed) return null;
		return {
			type: "original",
			text: trimmed,
			createdAt: Date.now(),
		};
	}
	const surl = data?.surl?.trim();
	const payload = {
		type: "surl",
		surl,
		pwd: data?.pwd?.trim() || "",
		domain: data?.domain?.trim() || DEFAULT_DOMAIN,
		createdAt: Date.now(),
	};
	return surl ? payload : null;
}
