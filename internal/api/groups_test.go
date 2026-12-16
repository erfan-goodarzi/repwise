package api

import (
	"encoding/json"
	"net/http"
	"path/filepath"
	"slices"
	"testing"

	"repwise/internal/store"
)

func TestWorkoutGroups(t *testing.T) {
	path := filepath.Join(t.TempDir(), "workouts.json")
	workouts, err := store.New(path)
	if err != nil {
		t.Fatal(err)
	}
	handler := NewHandler(workouts, testWebDir)
	exercises := workouts.Snapshot().Exercises
	var ids []string
	for _, exercise := range exercises {
		ids = append(ids, exercise.ID)
	}
	for len(ids) < 10 {
		exercise, err := workouts.AddExercise(store.Exercise{
			Name: "Test exercise", DefaultSets: 3, DefaultReps: 10,
		})
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, exercise.ID)
	}

	const groupsPath = "/api/groups"
	payload := func(name string, members []string) string {
		t.Helper()
		data, err := json.Marshal(store.Group{Name: name, ExerciseIDs: members})
		if err != nil {
			t.Fatal(err)
		}
		return string(data)
	}
	request(t, handler, "POST", groupsPath, payload("Push day", nil), http.StatusBadRequest)
	request(t, handler, "POST", groupsPath, payload("Push day", []string{"missing"}), http.StatusBadRequest)
	request(t, handler, "POST", groupsPath, payload("Push day", []string{ids[0], ids[0]}), http.StatusBadRequest)
	response := request(t, handler, "POST", groupsPath, payload("Push day", ids), http.StatusCreated)
	var group store.Group
	if err := json.Unmarshal(response.Body.Bytes(), &group); err != nil || !slices.Equal(group.ExerciseIDs, ids) {
		t.Fatalf("invalid created group: %s (%v)", response.Body, err)
	}

	groupPath := groupsPath + "/" + group.ID
	request(t, handler, "DELETE", "/api/exercises/"+ids[0], "", http.StatusNoContent)
	request(t, handler, "POST", groupsPath, payload("New group", []string{ids[0]}), http.StatusBadRequest)
	remaining := ids[:5]
	request(t, handler, "PUT", groupPath, payload("Upper body", remaining), http.StatusOK)

	reloaded, err := store.New(path)
	if err != nil {
		t.Fatal(err)
	}
	handler = NewHandler(reloaded, testWebDir)
	response = request(t, handler, "GET", "/api/data", "", http.StatusOK)
	var snapshot store.Data
	if err := json.Unmarshal(response.Body.Bytes(), &snapshot); err != nil {
		t.Fatal(err)
	}
	if len(snapshot.Groups) != 1 || snapshot.Groups[0].ID != group.ID || snapshot.Groups[0].Name != "Upper body" ||
		!slices.Equal(snapshot.Groups[0].ExerciseIDs, remaining) {
		t.Fatalf("invalid reloaded groups: %+v", snapshot.Groups)
	}

	request(t, handler, "DELETE", groupPath, "", http.StatusNoContent)
	request(t, handler, "DELETE", groupPath, "", http.StatusNotFound)
	if after := reloaded.Snapshot(); len(after.Groups) != 0 || len(after.Sessions) != len(snapshot.Sessions) {
		t.Fatal("deleting the group should preserve workout history")
	}
}
