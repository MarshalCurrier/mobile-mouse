package main

import (
	"flag"
	"fmt"
	"log"
	"net"
	"os"

	"github.com/MarshalCurrier/mobile-mouse/internal/server"
	"github.com/MarshalCurrier/mobile-mouse/internal/startup"
	"github.com/MarshalCurrier/mobile-mouse/internal/tray"
)

const version = "0.2.8"

func main() {
	port := flag.Int("port", 8080, "server port")
	useTLS := flag.Bool("tls", false, "enable TLS (HTTPS)")
	noMDNS := flag.Bool("no-mdns", false, "disable mDNS discovery")
	noTray := flag.Bool("no-tray", false, "run in terminal mode (no system tray)")
	startupCmd := flag.String("startup", "", "manage startup: install, remove, status")
	flag.Parse()

	// Handle startup commands
	if *startupCmd != "" {
		handleStartup(*startupCmd)
		return
	}

	ip := getOutboundIP()
	scheme := "http"
	if *useTLS {
		scheme = "https"
	}
	url := fmt.Sprintf("%s://%s:%d", scheme, ip, *port)

	srv, err := server.New(server.Config{
		Port:    *port,
		UseTLS:  *useTLS,
		UseMDNS: !*noMDNS,
		Version: version,
		URL:     url,
	})
	if err != nil {
		log.Fatalf("Failed to create server: %v", err)
	}

	// Start HTTP server in background
	go func() {
		log.Fatal(srv.Start())
	}()

	if *noTray {
		// Terminal mode — print info and block
		fmt.Println("╔══════════════════════════════════════╗")
		fmt.Println("║         Mobile Mouse v" + version + "          ║")
		fmt.Println("╚══════════════════════════════════════╝")
		fmt.Println()
		if startup.IsInstalled() {
			fmt.Println("  [Startup: enabled]")
		} else {
			fmt.Println("  [Startup: disabled — run with --startup install]")
		}
		fmt.Printf("\n  URL: %s\n", url)
		fmt.Printf("  QR:  %s/qr\n\n", url)
		fmt.Println("Press Ctrl+C to stop.")
		select {} // block forever
	} else {
		// System tray mode
		fmt.Printf("Mobile Mouse v%s running at %s\n", version, url)
		fmt.Println("Look for the icon in your system tray.")
		tray.Run(tray.Config{
			URL:     url,
			Version: version,
			OnQuit: func() {
				srv.Shutdown()
				os.Exit(0)
			},
		})
	}
}

func handleStartup(cmd string) {
	switch cmd {
	case "install":
		if err := startup.Install(); err != nil {
			fmt.Fprintf(os.Stderr, "Failed to enable startup: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("Mobile Mouse will now start automatically with Windows.")
	case "remove":
		if err := startup.Remove(); err != nil {
			fmt.Fprintf(os.Stderr, "Failed to disable startup: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("Mobile Mouse removed from Windows startup.")
	case "status":
		if startup.IsInstalled() {
			fmt.Println("Startup: enabled")
		} else {
			fmt.Println("Startup: disabled")
		}
	default:
		fmt.Fprintf(os.Stderr, "Unknown startup command %q. Use: install, remove, status\n", cmd)
		os.Exit(1)
	}
}

func getOutboundIP() string {
	conn, err := net.Dial("udp", "8.8.8.8:80")
	if err != nil {
		addrs, err := net.InterfaceAddrs()
		if err != nil {
			return "127.0.0.1"
		}
		for _, addr := range addrs {
			if ipnet, ok := addr.(*net.IPNet); ok && !ipnet.IP.IsLoopback() && ipnet.IP.To4() != nil {
				return ipnet.IP.String()
			}
		}
		return "127.0.0.1"
	}
	defer conn.Close()
	return conn.LocalAddr().(*net.UDPAddr).IP.String()
}
