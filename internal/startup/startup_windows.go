//go:build windows

package startup

import (
	"fmt"
	"os"
	"path/filepath"

	"golang.org/x/sys/windows/registry"
)

const (
	regKey   = `Software\Microsoft\Windows\CurrentVersion\Run`
	regValue = "MobileMouse"
)

func Install() error {
	exe, err := os.Executable()
	if err != nil {
		return fmt.Errorf("failed to get executable path: %w", err)
	}
	exe, err = filepath.Abs(exe)
	if err != nil {
		return fmt.Errorf("failed to resolve path: %w", err)
	}

	key, _, err := registry.CreateKey(registry.CURRENT_USER, regKey, registry.SET_VALUE)
	if err != nil {
		return fmt.Errorf("failed to open registry key: %w", err)
	}
	defer key.Close()

	if err := key.SetStringValue(regValue, `"`+exe+`"`); err != nil {
		return fmt.Errorf("failed to set registry value: %w", err)
	}

	return nil
}

func Remove() error {
	key, err := registry.OpenKey(registry.CURRENT_USER, regKey, registry.SET_VALUE)
	if err != nil {
		return fmt.Errorf("failed to open registry key: %w", err)
	}
	defer key.Close()

	if err := key.DeleteValue(regValue); err != nil {
		return fmt.Errorf("failed to delete registry value: %w", err)
	}

	return nil
}

func IsInstalled() bool {
	key, err := registry.OpenKey(registry.CURRENT_USER, regKey, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer key.Close()

	_, _, err = key.GetStringValue(regValue)
	return err == nil
}
