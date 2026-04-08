package server

import (
	"fmt"
	"net/http"

	qrterminal "github.com/mdp/qrterminal/v3"
	"strings"
)

func handleQRPage(url, version string) http.HandlerFunc {
	// Pre-generate the QR code as text
	var buf strings.Builder
	qrterminal.GenerateWithConfig(url, qrterminal.Config{
		Level:     qrterminal.L,
		Writer:    &buf,
		BlackChar: qrterminal.BLACK_BLACK,
		WhiteChar: qrterminal.WHITE_WHITE,
		QuietZone: 1,
	})
	qrText := buf.String()

	page := fmt.Sprintf(`<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Mobile Mouse - Connect</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#111214;color:#e8eaf0;font-family:-apple-system,system-ui,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh}
.card{text-align:center;padding:40px;max-width:500px}
h1{font-size:28px;margin-bottom:8px}
.version{color:#8b90a0;font-size:13px;margin-bottom:32px}
.qr{background:#fff;display:inline-block;padding:16px;border-radius:12px;margin-bottom:24px}
.qr pre{font-size:3px;line-height:3px;letter-spacing:0;font-family:monospace;color:#000}
.url{font-family:monospace;font-size:18px;color:#4d8ef7;margin-bottom:8px}
.hint{color:#55596a;font-size:13px;margin-top:16px}
.btn{display:inline-block;margin-top:20px;padding:10px 24px;background:#4d8ef7;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;cursor:pointer;border:none}
.btn:hover{background:#3570d4}
</style>
</head>
<body>
<div class="card">
<h1>Mobile Mouse</h1>
<p class="version">v%s</p>
<div class="qr"><pre>%s</pre></div>
<p class="url">%s</p>
<p class="hint">Scan the QR code with your phone or open the URL in your mobile browser</p>
<button class="btn" onclick="navigator.clipboard.writeText('%s').then(()=>this.textContent='Copied!')">Copy URL</button>
</div>
</body>
</html>`, version, qrText, url, url)

	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write([]byte(page))
	}
}
