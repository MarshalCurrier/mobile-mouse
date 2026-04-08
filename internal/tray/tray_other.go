//go:build !windows

package tray

type Config struct {
	URL     string
	Version string
	OnQuit  func()
}

func Run(cfg Config) {
	// System tray not supported on this platform — block forever
	select {}
}
