// Command activity saves public GitHub and Codeforces activity to activity.json.
// Run it from the repository root: go run tools/activity/main.go
package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"time"
)

const (
	githubUser     = "Shashwatx7"
	codeforcesUser = "snowman_7"
	file           = "activity.json"
)

type Activity struct {
	Updated    string         `json:"updated"`    // last day in the GitHub calendar
	GitHub     map[string]int `json:"github"`     // date -> contributions
	Codeforces map[string]int `json:"codeforces"` // problem rating -> problems solved
}

var client = &http.Client{Timeout: 30 * time.Second}

func get(url string) ([]byte, error) {
	res, err := client.Get(url)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s: %s", url, res.Status)
	}
	return io.ReadAll(res.Body)
}

var (
	dayCell = regexp.MustCompile(`data-date="([\d-]+)" id="([\w-]+)"`)
	tooltip = regexp.MustCompile(`<tool-tip[^>]*for="([\w-]+)"[^>]*>(\d+) contribution`)
)

// parseCalendar reads the contribution calendar page. Days with none are left out.
func parseCalendar(page string) (days map[string]int, last string) {
	counts := map[string]int{}
	for _, m := range tooltip.FindAllStringSubmatch(page, -1) {
		counts[m[1]], _ = strconv.Atoi(m[2])
	}
	days = map[string]int{}
	for _, m := range dayCell.FindAllStringSubmatch(page, -1) {
		date, id := m[1], m[2]
		if counts[id] > 0 {
			days[date] = counts[id]
		}
		if date > last {
			last = date
		}
	}
	return days, last
}

// countSolved counts each solved problem once, grouped by its rating.
func countSolved(body []byte) (map[string]int, error) {
	var reply struct {
		Status string
		Result []struct {
			Verdict string
			Problem struct {
				ContestID int
				Index     string
				Rating    int
			}
		}
	}
	if err := json.Unmarshal(body, &reply); err != nil {
		return nil, err
	}
	if reply.Status != "OK" {
		return nil, fmt.Errorf("codeforces status %q", reply.Status)
	}
	seen := map[string]bool{}
	solved := map[string]int{}
	for _, s := range reply.Result {
		key := fmt.Sprint(s.Problem.ContestID, s.Problem.Index)
		if s.Verdict != "OK" || s.Problem.Rating == 0 || seen[key] {
			continue
		}
		seen[key] = true
		solved[strconv.Itoa(s.Problem.Rating)]++
	}
	return solved, nil
}

func main() {
	// Start from the saved file, so one site being down doesn't wipe its data
	var a Activity
	if old, err := os.ReadFile(file); err == nil {
		if err := json.Unmarshal(old, &a); err != nil {
			log.Fatal(err)
		}
	}

	if page, err := get("https://github.com/users/" + githubUser + "/contributions"); err != nil {
		log.Print(err)
	} else if days, last := parseCalendar(string(page)); last == "" {
		log.Print("no days found in the GitHub calendar")
	} else {
		a.GitHub, a.Updated = days, last
	}

	if body, err := get("https://codeforces.com/api/user.status?handle=" + codeforcesUser); err != nil {
		log.Print(err)
	} else if solved, err := countSolved(body); err != nil {
		log.Print(err)
	} else {
		a.Codeforces = solved
	}

	out, err := json.MarshalIndent(a, "", "  ")
	if err != nil {
		log.Fatal(err)
	}
	if err := os.WriteFile(file, append(out, '\n'), 0o644); err != nil {
		log.Fatal(err)
	}
}
