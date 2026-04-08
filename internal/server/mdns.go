package server

import (
	"context"
	"fmt"
	"os"

	"github.com/grandcat/zeroconf"
)

type MDNSServer struct {
	server *zeroconf.Server
}

func StartMDNS(port int) (*MDNSServer, error) {
	hostname, _ := os.Hostname()
	if hostname == "" {
		hostname = "mobile-mouse"
	}

	server, err := zeroconf.Register(hostname, "_mobilemouse._tcp", "local.", port, nil, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to register mDNS service: %w", err)
	}

	return &MDNSServer{server: server}, nil
}

func (m *MDNSServer) Shutdown() {
	if m.server != nil {
		m.server.Shutdown()
	}
}

// Discover searches for Mobile Mouse servers on the local network (used for testing).
func Discover(ctx context.Context) ([]*zeroconf.ServiceEntry, error) {
	resolver, err := zeroconf.NewResolver(nil)
	if err != nil {
		return nil, err
	}

	entries := make(chan *zeroconf.ServiceEntry)
	var results []*zeroconf.ServiceEntry

	go func() {
		for entry := range entries {
			results = append(results, entry)
		}
	}()

	if err := resolver.Browse(ctx, "_mobilemouse._tcp", "local.", entries); err != nil {
		return nil, err
	}

	<-ctx.Done()
	return results, nil
}
