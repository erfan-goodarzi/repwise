package api

import (
	"net/http"

	"repwise/internal/store"
)

// NewHandler serves the workout API and frontend files.
func NewHandler(workouts *store.Store, webDir string) http.Handler {
	api := apiHandler{store: workouts}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/data", api.data)
	mux.HandleFunc("GET /api/exercises", api.exercises)
	mux.HandleFunc("POST /api/exercises", api.createExercise)
	mux.HandleFunc("PUT /api/exercises/{id}", api.updateExercise)
	mux.HandleFunc("DELETE /api/exercises/{id}", api.archiveExercise)
	mux.HandleFunc("POST /api/exercises/{id}/restore", api.restoreExercise)
	mux.HandleFunc("POST /api/groups", api.saveGroup)
	mux.HandleFunc("PUT /api/groups/{id}", api.saveGroup)
	mux.HandleFunc("DELETE /api/groups/{id}", api.deleteGroup)
	mux.HandleFunc("GET /api/sessions", api.sessions)
	mux.HandleFunc("PUT /api/sessions/{date}", api.saveSession)
	mux.HandleFunc("DELETE /api/sessions/{date}", api.deleteSession)
	mux.Handle("GET /", http.FileServer(http.Dir(webDir)))
	return mux
}
