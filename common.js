//字节异或加密
function xorBytes(bytes, password) {
	const key = new TextEncoder().encode(password);
	const result = new Uint8Array(bytes.length);
	for (let i = 0; i < bytes.length; i++) {
		result[i] = bytes[i] ^ key[i % key.length];
	}
	return result;
}
//字节转换为Base64url
function byteToBase64url(bytes, password) {
	const xored = xorBytes(bytes, password);
	return xored.toBase64({ alphabet: 'base64url', omitPadding: true });
}
//Base64异或转换
function xorBase64Url(dataBase64Url, password) {
	if (!password || dataBase64Url?.length < 2) return dataBase64Url; //短路直接返回
	const bytes = Uint8Array.fromBase64(dataBase64Url, { alphabet: 'base64url' });
	return byteToBase64url(bytes, password);
}
//任意字符串异或Base64
function encryptToUrlSafe(text, password) {
	const bytes = new TextEncoder().encode(text);
	return byteToBase64url(bytes, password);
}
//还原 Base64
function decryptFromUrlSafe(dataBase64Url, password) {
	const bytes = Uint8Array.fromBase64(dataBase64Url, { alphabet: 'base64url' });
	const xored = xorBytes(bytes, password);
	return new TextDecoder().decode(xored);
}

//生成网盘地址
function panUrl(surl, pwd, domain = "pan.baidu.com"){
	const url = new URL(surl, `https://${domain}/s/`);
	if (pwd) url.searchParams.set("pwd", pwd);
	return url;
}