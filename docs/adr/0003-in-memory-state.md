# In-memory state only

Status: accepted

Rooms, players and rounds live in server memory. There is no database, no accounts, no scores and no leaderboard. A restart drops all rooms.

Why: nothing in v1 needs to outlive a session, and a database would add a dependency, migrations and a second container for no benefit.

Consequence: the server runs as a single instance; rooms cannot be spread across replicas.
