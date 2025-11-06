const className_displayNone = "display-none";

function main(){
	const form = document.getElementById("form_input");
	const xpass = document.getElementById("xpass");
	xpass.value = localStorage.getItem(xpass.id);
	xpass.onchange = function(){
		localStorage.setItem(this.id, this.value);
	}
	const svglink = document.getElementById("svglink");
	svglink.onclick = async function() {
		try {
			await navigator.clipboard.writeText(this.textContent);
			console.log('文本已复制到剪贴板');
		} catch (err) {
			console.error('复制失败:', err);
		}
	};
	const svgimg = document.getElementById("svgimg");
	const panlink = document.getElementById("panlink");

	const storageModeFieldsets = [
		document.getElementById("storage_mode_surl"),
		document.getElementById("storage_mode_original"),
	];
	form.onchange = function(){
		const data = new FormData(this);
		const storageMode = data.get("storage_mode");
		storageModeFieldsets.forEach(field=>{
			const disable = field.id !== `storage_mode_${storageMode}`;
			//field.disabled = disable;
			field.classList.toggle(className_displayNone, disable);
		});
		const data2 = new FormData(this);
		console.log(data2);
		const xpass = data.get("xpass");
		let svgUrl;
		if (storageMode === "original") {
			svgUrl = generateSvgUrl(data.get("original_text"), xpass);
		} else if (storageMode === "surl") {
			const surl = data.get("surl"), pwd = data.get("pwd"), domain = data.get("domain");
			const panurl = panUrl(surl, pwd, domain);
			panlink.value = panurl;
			svgUrl = generateSvgUrl({surl, pwd, domain}, xpass);
		}
		svglink.value = svgUrl;
		svgimg.src = svgUrl;
	}
	form.onchange();
	
	const paste = document.getElementById("paste");
	const domainInput = document.getElementById("domain");
	const surlInput = document.getElementById("surl");
	const pwdInput = document.getElementById("pwd");

	// 监听输入（包括粘贴、手动输入）
	paste.addEventListener('input', function () {
		const text = this.value;
		const result = parsePanLink(text);

		if (result) {
			domainInput.value = result.domain;
			surlInput.value = result.surl;
			pwdInput.value = result.pwd;
			
			// 可触发 form change 以更新预览
			form.dispatchEvent(new Event('change'));
		}
	});
}

// 网盘链接解析函数
function parsePanLink(text) {
	if (!text) return null;

	const urlObj = {
		domain: null,
		surl: null,
		pwd: null
	}
	
	const urlMatch = text.match(/https?:\/\/(?<domain>[^\\]+)\/s\/(?<surl>[a-zA-Z0-9_-]+)(?:[?&#](?:share_pwd|pwd)=(?<pwd>[a-zA-Z0-9]+))?/i);
	if (urlMatch) {
		Object.assign(urlObj, urlMatch.groups);
	}

	//提取码
	if (!urlObj.pwd) {
		const pwdMatch = text.match(/提取码(?:：|:)\s*(?<pwd>[a-zA-Z0-9]{4})/i);
		if (pwdMatch) {
			urlObj.pwd = pwdMatch.groups.pwd;
		}
	}

	return urlObj;
}

function generateSvgUrl(data, xpass) {
	const url = new URL("qr.svg", location);
	if (xpass) url.searchParams.set("x", xpass);
	if (typeof data === "string") {
		if (data) url.searchParams.set("txt", xpass ? encryptToUrlSafe(data, xpass) : data);
	} else {
		const {surl, pwd, domain} = data;
		if (domain && domain !== "pan.baidu.com") url.searchParams.set("d", domain);
		url.searchParams.set("s", encryptToUrlSafe(surl, xpass));
		url.searchParams.set("p", encryptToUrlSafe(pwd, xpass));
	}
	return url;
}
window.onload = main;