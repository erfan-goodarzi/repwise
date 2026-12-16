package store

import (
	"sort"
	"time"
)

func seedData(today time.Time) Data {
	weight := func(v float64) *float64 { return &v }

	exercises := []Exercise{
		{ID: "ex_pushups", Name: "Push-Ups", DefaultSets: 3, DefaultReps: 10},
		{ID: "ex_goblet_squat", Name: "Goblet Squat", DefaultSets: 3, DefaultReps: 8, DefaultWeight: weight(10)},
		{ID: "ex_db_row", Name: "One-Arm Dumbbell Row", DefaultSets: 3, DefaultReps: 8, DefaultWeight: weight(10)},
		{ID: "ex_overhead_press", Name: "Overhead Press", DefaultSets: 3, DefaultReps: 8, DefaultWeight: weight(6)},
		{ID: "ex_glute_bridge", Name: "Glute Bridge", DefaultSets: 3, DefaultReps: 12},
		{ID: "ex_reverse_lunge", Name: "Reverse Lunge", DefaultSets: 3, DefaultReps: 10},
		{ID: "ex_db_curl", Name: "Dumbbell Curl", DefaultSets: 3, DefaultReps: 8, DefaultWeight: weight(6)},
	}

	sessions := []Session{
		{
			ID:   "s_" + today.Format("2006-01-02"),
			Date: today.Format("2006-01-02"),
			LoggedExercises: []LoggedExercise{
				{ExerciseID: "ex_pushups", Sets: []Set{{Reps: 10}, {Reps: 9}, {Reps: 8}}},
				{ExerciseID: "ex_goblet_squat", Sets: []Set{{Reps: 8, Weight: weight(10)}, {Reps: 7, Weight: weight(10)}}},
			},
		},
		{
			ID:   "s_" + today.AddDate(0, 0, -1).Format("2006-01-02"),
			Date: today.AddDate(0, 0, -1).Format("2006-01-02"),
			LoggedExercises: []LoggedExercise{
				{ExerciseID: "ex_pushups", Sets: []Set{{Reps: 12}, {Reps: 11}}},
			},
		},
	}

	data := Data{Exercises: exercises, Sessions: sessions}
	sort.Slice(data.Sessions, func(i, j int) bool {
		return data.Sessions[i].Date < data.Sessions[j].Date
	})
	return data
}
