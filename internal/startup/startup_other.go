//go:build !windows

package startup

import "fmt"

func Install() error     { return fmt.Errorf("startup registration not supported on this platform") }
func Remove() error      { return fmt.Errorf("startup registration not supported on this platform") }
func IsInstalled() bool  { return false }
