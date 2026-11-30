# Use-case diagram

Four actors and the use cases they start. Rules behind each case: [AUTH_TECHNICAL_DESCRIPTION.md](AUTH_TECHNICAL_DESCRIPTION.md) (roles), [VIDEO_TECHNICAL_DESCRIPTION.md](VIDEO_TECHNICAL_DESCRIPTION.md) (video), [QUIZ_TECHNICAL_DESCRIPTION.md](QUIZ_TECHNICAL_DESCRIPTION.md) (quiz). Picture: [img/use-case.png](img/use-case.png).

```mermaid
flowchart LR
    G([Guest])
    S([Student])
    T([Teacher])
    A([Administrator])
    Y[[YouTube]]

    subgraph LMS[Mini LMS]
        UC1(Browse and search course catalog)
        UC2(Register / log in)
        UC3(Enroll in a course)
        UC4(Watch lesson video — progress counted)
        UC5(Read text lesson and practice)
        UC6(Take final course quiz)
        UC7(View my grades and quiz result)
        UC8(Change password)
        UC9(Create and edit courses, modules, lessons)
        UC10(Grade students)
        UC11(View student progress and quiz results)
        UC12(Search students)
        UC13(Manage users and roles)
        UC14(Issue one-time password reset code)
    end

    G --- UC1
    G --- UC2
    S --- UC1
    S --- UC3
    S --- UC4
    S --- UC5
    S --- UC6
    S --- UC7
    S --- UC8
    T --- UC9
    T --- UC10
    T --- UC11
    T --- UC12
    T --- UC8
    A --- UC13
    A --- UC14
    A --- UC12
    A --- UC9
    UC4 -.- Y
    UC6 -. "opens after all lessons" .- UC4
```

| Actor | Main use cases |
|---|---|
| Guest | Browse catalog, register, log in |
| Student | Enroll, watch videos, read lessons, take the final quiz, see grades |
| Teacher | Manage course content, grade, see progress and quiz results, search students |
| Administrator | Manage users and roles, issue reset codes, search students, edit any course |
| YouTube (external system) | Plays lesson videos through the official player |
