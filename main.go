package main

import (
	"flag"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/MarshalCurrier/mobile-mouse/internal/server"
	qrterminal "github.com/mdp/qrterminal/v3"
)

const version = "0.1.0"

func main() {
	port := flag.Int("port", 8080, "server port")
	noTLS := flag.Bool("no-tls", false, "disable TLS (use HTTP instead of HTTPS)")
	noMDNS := flag.Bool("no-mdns", false, "disable mDNS discovery")
	flag.Parse()

	ip := getOutboundIP()
	scheme := "https"
	if *noTLS {
		scheme = "http"
	}
	url := fmt.Sprintf("%s://%s:%d", scheme, ip, *port)

	fmt.Println("╔══════════════════════════════════════╗")
	fmt.Println("║         Mobile Mouse v" + version + "          ║")
	fmt.Println("╚══════════════════════════════════════╝")
	fmt.Println()
	fmt.Println("Scan this QR code with your phone:")
	fmt.Println()
	qrterminal.GenerateWithConfig(url, qrterminal.Config{
		Level:     qrterminal.L,
		Writer:    os.Stdout,
		BlackChar: qrterminal.BLACK,
		WhiteChar: qrterminal.WHITE,
		QuietZone: 1,
	})
	fmt.Println()
	fmt.Printf("Or open: %s\n", url)
	fmt.Println()

	srv, err := server.New(server.Config{
		Port:    *port,
		UseTLS:  !*noTLS,
		UseMDNS: !*noMDNS,
		Version: version,
	})
	if err != nil {
		log.Fatalf("Failed to create server: %v", err)
	}

	// Graceful shutdown
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		<-sigCh
		fmt.Println("\nShutting down...")
		srv.Shutdown()
		os.Exit(0)
	}()

	log.Fatal(srv.Start())
}

func getOutboundIP() string {
	conn, err := net.Dial("udp", "8.8.8.8:80")
	if err != nil {
		// Fallback: find first non-loopback address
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
