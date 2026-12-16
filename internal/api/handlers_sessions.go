package api

import (
	"net/http"

	"repwise/internal/store"
)

func (a apiHandler) sessions(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.store.Snapshot().Sessions)
}

func (a apiHandler) saveSession(w http.ResponseWriter, r *http.Request) {
	var input store.Session
	if !readJSON(w, r, &input) {
		return
	}
	session, err := a.store.UpsertSession(r.PathValue("date"), input.LoggedExercises)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, session)
}

func (a apiHandler) deleteSession(w http.ResponseWriter, r *http.Request) {
	if err := a.store.DeleteSession(r.PathValue("date")); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
