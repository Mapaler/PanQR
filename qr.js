//const SVG_NS = document.documentElement.namespaceURI; //http://www.w3.org/2000/svg
(async function(urlStr) {
	try {
		const url = new URL(urlStr);
		const content = await parseURL(url);
		const contentStr = typeof content === "string" ? content : content.toString();
		const qrcode = new QRCode({
			content: contentStr,
			// padding: 4,
			// width: 256,
			// height: 256,
			// color: "#000000",
			// background: "#ffffff",
			ecl: "L",
			join: true,
			container: "g"
		});

		const contentBox = document.getElementById('contentBox');
		contentBox.innerHTML = qrcode.svg();

		const {width, height} = qrcode.options;
		const svg = document.documentElement;
		svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
		// svg.viewBox.baseVal.width = width;
		// svg.viewBox.baseVal.height = height;
	} catch (error) {
		console.error("生成二维码失败", error);
	}
})(document.URL);

async function parseURL(url){
	const encodedPayload = url.searchParams.get("d") || url.searchParams.get("payload");
	let payload = null;
	if (encodedPayload) {
		const urlPassword = url.searchParams.get("pwd")?.trim();
		const isEncryptedPayload = encodedPayload?.[0] === "1";
		payload = await decodePayloadFromUrl(encodedPayload, () => urlPassword || "").catch((error) => {
			console.error("使用链接密码解密失败", error);
			return null;
		});
		if (!payload && isEncryptedPayload) {
			payload = await decodePayloadFromUrl(encodedPayload, async () => {
				const input = window.prompt("请输入混淆密码以解密二维码内容") ?? "";
				return input.trim();
			}).catch((error) => {
				console.error("解密二维码失败", error);
				return null;
			});
		}
	}
	if (!payload) {
		const token = url.searchParams.get("token");
		payload = token ? loadPayload(token) : null;
	}
	if (!payload) throw new Error("二维码数据不存在或已过期");
	if (payload.type === "original") {
		return payload.text ?? "";
	}
	if (payload.type === "surl") {
		return panUrl(
			payload.surl,
			payload.pwd,
			payload.domain || "pan.baidu.com"
		);
	}
	throw new Error("未知的数据类型");
}

function loadPayload(token) {
	try {
		const stored = sessionStorage.getItem(`${PAYLOAD_STORAGE_PREFIX}${token}`);
		return stored ? JSON.parse(stored) : null;
	} catch (error) {
		console.error("读取二维码数据失败", error);
		return null;
	}
}
