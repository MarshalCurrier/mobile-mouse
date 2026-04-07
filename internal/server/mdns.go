package server

import (
	"fmt"
	"os"

	"github.com/hashicorp/mdns"
)

func StartMDNS(port int) (*mdns.Server, error) {
	hostname, _ := os.Hostname()
	if hostname == "" {
		hostname = "mobile-mouse"
	}

	service, err := mdns.NewMDNSService(hostname, "_mobilemouse._tcp", "", "", port, nil, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create mDNS service: %w", err)
	}

	srv, err := mdns.NewServer(&mdns.Config{Zone: service})
	if err != nil {
		return nil, fmt.Errorf("failed to start mDNS server: %w", err)
	}

	return srv, nil
}
