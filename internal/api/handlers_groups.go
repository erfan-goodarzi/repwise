package api

import (
	"net/http"

	"repwise/internal/store"
)

func (a apiHandler) saveGroup(w http.ResponseWriter, r *http.Request) {
	var input store.Group
	if !readJSON(w, r, &input) {
		return
	}
	id := r.PathValue("id")
	group, err := a.store.SaveGroup(id, input)
	if err != nil {
		writeStoreError(w, err)
		return
	}
	status := http.StatusOK
	if id == "" {
		status = http.StatusCreated
	}
	writeJSON(w, status, group)
}

func (a apiHandler) deleteGroup(w http.ResponseWriter, r *http.Request) {
	if err := a.store.DeleteGroup(r.PathValue("id")); err != nil {
		writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
