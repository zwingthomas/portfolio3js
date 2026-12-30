---
title: What a loop is for
date: 2026-12-28
summary: A harness repeats. The part worth designing is what it refuses to repeat.
tags: [harnesses, loops, philosophy]
steers: [fisher-why-k]
---

An elevator is a machine for making the same trip again. Nobody thinks of it that way, because no two rides are for the same reason. The trip repeats. What it carries does not.

I build machines like that for software. A harness picks one task, hands it to a coding agent, runs the tests, and then either lands the commit or writes down why it could not. Then it goes round again. The one that builds Traxii has gone round more than 14,000 times.

It took me a long time to see which part of that I was actually designing.

It is not the repetition. Repetition is cheap, and a loop that only repeats gives you the same mistake at scale. It is not the agent either, which changes every few months whether I like it or not.

It is the gate. Each pass of the loop produces something a little different from the pass before: a different patch, a different reading of the task, a different way of being wrong. The gate decides which of those differences are kept. Everything I have learned about harnesses is a lesson about that decision: who makes it (a supervisor in code, never the agent being judged), what it is allowed to look at, and what happens to the work it turns away.

So a loop is not a way to do one thing many times. It is a way to make many different things and keep the ones that hold. The sameness is the frame. The differences are the product.

That turns out to be true well outside software, which is why this is a journal and not a changelog. The questions I keep coming back to are the ones a loop keeps raising. What do you lose when a process gets fast enough that nobody watches each turn? When does a tool that repeats for you start deciding for you? What is the difference between a system that is supervised and one that is only observed?

I will write here when a loop teaches me something: about technology, about philosophy, or about whatever the two have in common that week. There is no schedule.

The shelf beside this log is what I steer by. None of it is mine. It is linked, not reposted, and a place on it means I think the thing is worth arguing with.
