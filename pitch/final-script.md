# Speaking script: Freeze, final presentation

ISDN 1001 · Final presentation · Monday 30 Nov 2026, 10:30 to 13:30, room 6580
**Time: about 5 minutes, then 1 minute to play a round with the room if there's time.**

The words below are the same as each slide's speaker notes. Say them at a calm pace. The slides are at https://isdn1001.lbzeng.com/slides/final/ and the PDF is at https://isdn1001.lbzeng.com/files/freeze-final.pdf.

---

## Slide 1: “We should play sometime.”

*0:00–0:20.*

> At 8, Mandy played red light, green light every break. At 15, she played basketball three times a week, because school gave her the time, the team, the court and the coach. At 20, she still sees her friends most evenings. But everyone is on their phone.

## Slide 2: Target user: Mandy, Year 2, lives in hall

*0:20–0:40.*

> Mandy is my target user. She misses playing, but she worries about playing badly in front of friends. So she says, “We should play sometime,” and opens her phone. The persona comes from published research, and I’ve started a survey of my friend group.

## Slide 3: What stops a game today

*0:40–1:05.*

> More than half of Hong Kong adults don’t get enough activity. A game today has four barriers: getting people together, learning the rules, equipment and a court, and getting hurt. The first answer to my survey says the same: no equipment or space, it feels awkward, and nobody suggests it.

## Slide 4: Reframe, problem statement and how might we

*1:05–1:25.*

> So I changed the question. Finding a time when everyone’s free is hard. But friends already share time, in hall, after a meeting, waiting for food. How might we turn shared free minutes into play for university friend groups in order to help them laugh and move together more often?

## Slide 5: 6 ideas, scored on the 4 barriers and on whether everyone plays

*1:25–1:45.*

> I scored six ideas on the four barriers. Every Hand needs open space. A floor court needs a projector. A relay puts everyone back on their own phone. Minibus planned games but never started one. Only Freeze starts in seconds, with whoever is there.

## Slide 6: Freeze: everyone in front of the laptop is on the team

*1:45–2:15.*

> This is Freeze. Everyone in front of one laptop is on the team. There are three games, each with one rule: fill a shape with your bodies, show the right number of hands, or copy a pose. Then everyone freezes for three seconds, and the laptop checks who moved. There’s nothing to buy, nothing to book and no running.

## Slide 7: An adaptive redesign of two ideas that already work

*2:15–2:45.*

> Freeze redesigns two ideas that already work. From red light, green light, it keeps the move-then-freeze rule. From the Wii and Kinect, it keeps playing with your body in front of a screen. Then I changed five things. The laptop calls, so everyone plays. The camera judges everyone the same way. A laptop replaces the console. Nobody is out. The team loses points. Any room with enough floor becomes the playground.

## Slide 8: The AI: what goes in and what comes out

*2:45–3:15.*

> The AI has one job. The input is the camera picture, which never leaves the laptop. A pose model running in the browser turns it into 33 body points for each person, up to six people. Everything after that is normal code that I wrote: is the shape filled, are the hands above heads, who moved during the freeze. The AI doesn’t record, doesn’t recognise faces, and doesn’t send the picture anywhere.

## Slide 9: Interaction: once the camera is on, nobody touches the laptop

*3:15–3:40.*

> After one person opens it, nobody has to touch the laptop. A name tag over your head tells you the laptop can see you. Everyone raises both hands to start. Rings show which hands count, and the outline shows where to stand. Hands up works sitting down, and everything the voice says is also on screen.

## Slide 10: Hong Kong, 2030: how a Tuesday night in hall could look

*3:40–4:15.*

> Here’s how a Tuesday night in 2030 could look. Four friends sit in the common room, all on their phones. Kai opens Freeze on the screen. Name tags appear over everyone, Mandy too. They fill a shape, freeze, and Mandy wobbles. Everyone laughs. Two friends from next door join halfway. By 2030, Freeze could run on screens in halls, libraries and canteens, wherever friends already are.

## Slide 11: What failed, and what changed

*4:15–4:40.*

> A lot failed. The professor turned down my first topic, because it planned games but didn’t start them. My first version compared each picture with an empty-room photo. It kept pausing, so I switched to a pose model. It had one game. Now it has three. Name tags swapped, and two poses didn’t work. Each failure changed the design.

## Slide 12: Good and bad effects, and who runs it

*4:40–5:05.*

> Freeze has good effects: everyone plays, it’s free, and an old game comes back. It also has risks. The biggest is a camera in a shared room. So the picture never leaves the laptop. Shy players get a team score, not a ranking. Today anyone can open the link. Next, halls and societies could run Freeze nights.

## Slide 13: Stand up. Let’s play one round.

*5:05–6:00.*

> With Freeze, Mandy can play one round with the friends who are already there. So, can I ask four of you to stand up? Let’s play one round. (If there’s no time, say: try it yourself at the link on screen.)

## Slide 14: References

Not presented. Stop on the previous slide. Keep this one for questions and for the submitted file.

---

## Before 10:30

- [ ] **Practise three times with a timer.** Stop at the "Stand up" line. Each run should take about 5 minutes. If you go over, cut the notes on slides 3 and 12 first.
- [ ] **Test Freeze in the room, or in a room like it.**
  - Open https://isdn1001.lbzeng.com/freeze/ in Chrome on your laptop before the class starts, and allow the camera.
  - Check that the name tags appear when you stand 2 to 4 metres back.
  - Check that the sound is on, so the room can hear the voice.
- [ ] **Have a backup demo.** If the camera, the light or the room doesn't work, choose "Play with practice players". The game runs the same way, with pretend players.
- [ ] **Check the 53.8% figure.** It comes from the LCSD press release of 16 June 2023, but no one has opened that page yet. Open it and check the number. If it's wrong, change slide 3 and the poster.
- [ ] **Bring the PDF on a USB drive**, in case the room computer is offline: https://isdn1001.lbzeng.com/files/freeze-final.pdf
- [ ] **If more friends answer the survey,** update slide 3, slide 7 and the poster.

## Running the demo (slide 13)

1. Say the line, then switch to the Freeze tab.
2. Ask four people to stand 2 to 4 metres from the laptop.
3. Choose Shapes, and let the laptop count the players.
4. Everyone raises both hands to start.
5. Play one or two rounds, then come back to the slides or take questions. Don't play all 5 rounds unless there's time.

## Likely questions, and short answers

**"Isn't this just Kinect or Just Dance?"**
It's in the same family, and that's on purpose. The Wii and Kinect showed that group motion games work. Freeze changes what they needed: no console, no hand-held remote or depth camera, nothing to install, and a team score so nobody sits out. Slide 7 lists the changes.

**"Is a camera in a shared room a privacy problem?"**
It's the biggest risk. The picture stays on the laptop, nothing is recorded, and the AI doesn't recognise faces. It only finds body points. The name tags are numbers, not names.

**"Did you test it with real people?"**
Answer honestly. Say what you did, for example "I tested it on my own laptop" or "with X friends". Then say what's next: a playtest with a friend group, and the survey on the research page.

**"What happens with more than 6 people?"**
The pose model follows up to 6 people at a time. A bigger group can take turns, with a team per round.

**"What does the AI actually do?"**
One job: it turns the camera picture into 33 body points per person, plus a body outline in Shapes rounds. Everything else, like the score, the freeze check and the voice, is normal code with fixed rules. Slide 8 shows this.

**"Why is this 2030?"**
On-device AI is getting fast and cheap enough to run on any laptop or screen, with no cloud. By 2030, any screen in a hall, library or canteen could run it. The playing is still live and in person, which is a trend in the brief.

**"How would it make money, or who pays?"**
It costs almost nothing to run, because the AI runs on each laptop. It could stay free for students. Halls and universities could pay for it as part of student well-being, the way they pay for gyms and common rooms.

**"What about people who can't stand or move easily?"**
The Hands up game works sitting down, and every spoken line is also on screen. A seated version of every game is a good next step.
