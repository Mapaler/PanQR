//const SVG_NS = document.documentElement.namespaceURI; //http://www.w3.org/2000/svg
(function(urlStr) {
	const url = new URL(urlStr);
	const qrcode = new QRCode({
		content: parseURL(url).toString(),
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

})(document.URL);

function parseURL(url){
	const xpass = url.searchParams.get("x")
	//属于普通
	const plains = ['txt','text','url','plain'];
	for (const name of plains) {
		const data = url.searchParams.get(name);
		if (data) {
			return xpass ? decryptFromUrlSafe(url.searchParams.get(name), xpass) : data;
		}
	}
	const surl = url.searchParams.get("s") ?? url.searchParams.get("surl");
	const pwd = url.searchParams.get("p") ?? url.searchParams.get("pwd");
	const domain = url.searchParams.get("d") ?? url.searchParams.get("domain") ?? "pan.baidu.com";
	if (!surl) return 0x1bf52.toString();
	return panUrl(
		xpass ? decryptFromUrlSafe(surl, xpass) : surl,
		xpass ? decryptFromUrlSafe(pwd, xpass) : pwd,
		domain
	);
}