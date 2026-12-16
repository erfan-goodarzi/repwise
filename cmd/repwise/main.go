package main

import (
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"time"

	"repwise/internal/api"
	"repwise/internal/store"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "address to listen on")
	dataPath := flag.String("data", "data.json", "path to the JSON data file")
	webDir := flag.String("web", "web", "folder containing the web page")
	flag.Parse()

	workouts, err := store.New(*dataPath)
	if err != nil {
		log.Fatalf("could not open %s: %v", *dataPath, err)
	}

	// Listen first so the message below is only printed if startup succeeded.
	listener, err := net.Listen("tcp", *addr)
	if err != nil {
		log.Fatalf("could not listen on %s: %v\nIs Repwise already running on that port?", *addr, err)
	}

	server := &http.Server{
		Handler:           api.NewHandler(workouts, *webDir),
		ReadHeaderTimeout: 5 * time.Second,
	}

	fmt.Printf("\n  Repwise is running\n")
	fmt.Printf("  Open http://%s\n", listener.Addr())
	fmt.Printf("  Data: %s\n", *dataPath)

	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
		log.Fatalf("server error: %v", err)
	}
}
