
(function () {
	var ramy = document.querySelectorAll('iframe[src*="espolupracecz.go2cloud.org"], iframe[src*="produkty.espoluprace.cz"]');
	if (!ramy.length) { return; }

	function dorovnej(ram) {
		var pokusu = 0;
		function zkus() {
			if (typeof window.iframeLoad === 'function') {
				try { window.iframeLoad(ram); } catch (e) {}
				return;
			}
			pokusu = pokusu + 1;
			if (pokusu > 50) { return; }
			setTimeout(zkus, 200);
		}
		zkus();
	}

	for (var i = 0; i < ramy.length; i++) {
		(function (ram) {
			ram.addEventListener('load', function () { dorovnej(ram); });
			dorovnej(ram);
		})(ramy[i]);
	}
})();
