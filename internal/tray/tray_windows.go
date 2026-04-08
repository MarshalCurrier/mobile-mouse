//go:build windows

package tray

import (
	"fmt"
	"os/exec"

	"github.com/getlantern/systray"
	"github.com/MarshalCurrier/mobile-mouse/internal/startup"
)

type Config struct {
	URL     string
	Version string
	OnQuit  func()
}

func Run(cfg Config) {
	systray.Run(func() { onReady(cfg) }, func() {})
}

func onReady(cfg Config) {
	systray.SetTitle("Mobile Mouse")
	systray.SetTooltip(fmt.Sprintf("Mobile Mouse v%s\n%s", cfg.Version, cfg.URL))

	mShowQR := systray.AddMenuItem("Show QR Code", "Open QR code in browser")
	mCopyURL := systray.AddMenuItem("Copy URL", "Copy connection URL to clipboard")
	systray.AddSeparator()

	mStartup := systray.AddMenuItemCheckbox(
		"Start on Login",
		"Launch Mobile Mouse when Windows starts",
		startup.IsInstalled(),
	)
	systray.AddSeparator()

	mQuit := systray.AddMenuItem("Quit", "Stop the server and exit")

	go func() {
		for {
			select {
			case <-mShowQR.ClickedCh:
				exec.Command("rundll32", "url.dll,FileProtocolHandler", cfg.URL+"/qr").Start()

			case <-mCopyURL.ClickedCh:
				exec.Command("cmd", "/c", fmt.Sprintf("echo|set /p=%s| clip", cfg.URL)).Run()

			case <-mStartup.ClickedCh:
				if mStartup.Checked() {
					startup.Remove()
					mStartup.Uncheck()
				} else {
					startup.Install()
					mStartup.Check()
				}

			case <-mQuit.ClickedCh:
				if cfg.OnQuit != nil {
					cfg.OnQuit()
				}
				systray.Quit()
			}
		}
	}()
}
