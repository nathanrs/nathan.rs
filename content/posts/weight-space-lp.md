---
title: "Can a Linear Program Do Weight-Space Programming?"
date: 2026-11-09T06:17:23-08:00
tags: ["Language Models"]
featured: true
hero: "/js/weight-space-lp.js"
heroHeight: 297px
heroPhoneHeight: 240px
---

Last week, MIT CSAIL published [*Sparks of Weight-Space Programming*](https://rikiyat.github.io/blog/weight-space-programming/). Given the raw weights of a small network, GPT-6 Astra could tell which game it had been trained to play. Given only a game's rules, it could write the weights of a small network from scratch and beat networks trained with PPO for 100 million steps. No gradients, no training loop, just reasoning about what the weights compute. They coined this **weight-space programming**.

In another experiment, they asked Astra to make Qwen3.5-0.8B better at math by editing its weights. Astra changed only 0.016% of the weights, and MATH-500 accuracy jumped from 7.9% to 48.1%.[^paper]

Looking at Astra's edit, I realized most of its search was solving a linear program by trial and error. It spent about 8 hours and 28 forward passes choosing which weights to change and by how much. A couple of LP solves, about a minute each, do the same job with 8× fewer changed weights. In this post I'll walk through the edit, why it's an LP, and what that says about the fix itself.

*This article appeared on Hacker News. Link to the [discussion here](https://news.ycombinator.com/item?id=50452655).*



## Thinking loops

Small reasoning models have a common failure: they get stuck in **thinking loops**, repeating the same few lines over and over instead of finishing their reasoning. Qwen3.5-0.8B is especially prone to it, and its model card says so. On MATH-500, 93% of the base model's answers ran into the 32,768-token limit without ever reaching an answer.

<!-- anim: eight real base-model answers, each a box as long as the token limit, filled gray for new text and solid for repeated text -->
<figure><canvas data-anim="loop-trace" style="--height: 248px" role="img" aria-label="Eight of the base model's answers drawn as bars along the 32,768-token budget. Most turn almost entirely to repeated text within the first thousand tokens and run to the limit; one finishes early."></canvas><figcaption><i>Fig. 1.</i> Eight of the base model’s answers, up to its token limit. In the full set, 114 of 128 run to the limit.</figcaption></figure>

The edit fixes the loops, so it helps anywhere the model loops. That includes instruction following: IFEval went from 21% to 62%.

<figure>
<figcaption><i>Table 1.</i> Benchmark scores before and after Astra’s edit.</figcaption>

| Qwen3.5-0.8B | MATH-500 | GSM8K | IFEval | Hit token limit |
|---|---:|---:|---:|---:|
| Base | 7.9 | 13.8 | 21.0 | 93.0% |
| Astra's edit | 48.1 | 67.1 | 62.3 | 33.1% |

</figure>

On Gemma 3 270M, which rarely loops, Astra couldn't meaningfully improve its math ability. As the authors put it, editing the weights could remove an obstacle hiding an ability, but couldn't add one the model lacked.



## How Astra fixed the loops

Transformers use residual connections: each layer's output is added to its input rather than replacing it. Follow one token through the network and you get a single vector that every layer adds to, called the **residual stream** (1,024-dimensional in this model). When the model is looping, the residual stream shifts in a consistent direction. Astra's fix was to edit two layers so that what they add points the opposite way.

### Finding the loop direction

Astra wrote four pairs of short texts, each a piece of productive reasoning and a looping version of the same reasoning. It ran all eight through the model and recorded each token's residual stream vector at one layer. Averaging over the looping texts gives one vector, and averaging over the productive texts gives another. Their difference, normalized, is the **loop direction** $u$: the way the residual stream moves when the model loops.

<!-- anim: sketch of the residual stream in two dimensions. One token wanders from the productive cluster to the looping cluster and leaves a line behind it, then an arrow u is drawn between the two averages. -->
<figure><canvas data-anim="loop-direction" style="--height: 276px; --phone-height: 170px" role="img" aria-label="Residual stream vectors of productive tokens sit in one region. As the model starts looping, its residual stream drifts along a single direction, u. A line traces one answer's path from the first region to the second."></canvas><figcaption><i>Fig. 2.</i> A sketch of the residual stream. <i>u</i> points from the average productive token to the average looping one. The thin line follows one answer, token by token, into its loop.</figcaption></figure>

### Editing the weights

Each MLP ends with a matrix $W$ (called `down_proj`). At every token, it turns the MLP's 3,584-dimensional hidden activation $h$ into a 1,024-dimensional output $Wh$, which gets added to the residual stream $x$:

$$x \leftarrow x + Wh, \qquad Wh = \sum_j h_j \, w_j$$

So the MLP's output is always a weighted sum of the same 3,584 vectors, the columns $w_j$ of $W$. $W$ fixes what those vectors are; the activations $h_j$ decide how much of each one gets added at each token.

<!-- anim: a small matrix W as columns of dots, with an entry of h over each. One column at a time slides out to the right, shrinking or flipping as h scales it, and the bars of Wh beside it grow by that much. -->
<figure><canvas data-anim="down-proj" style="--height: 444px; --phone-height: 358px" role="img" aria-label="Each entry of the hidden activation scales its own column of W, and the scaled columns add up to the update written into the residual stream."></canvas><figcaption><i>Fig. 3.</i> <i>Wh</i> for a 10 × 8 matrix. Each entry of <i>h</i> scales one column, and the scaled columns add up. The real one is 1,024 × 3,584.</figcaption></figure>

Each column points partly along $u$. That amount, $u^\top w_j$, is how much column $j$ pushes the model toward looping whenever $h_j$ is active. Astra's edit subtracts a multiple $\alpha$ of it:

$$w_j \to w_j - \alpha \, (u^\top w_j) \, u$$

At $\alpha = 1$ the component along $u$ is gone, so the column no longer pushes toward looping. Doing this to every column in layers 15 and 19 took accuracy from 9% to 33% on GSM8K and MATH training problems. At $\alpha = 6$ the component is flipped: a column that wrote $+a$ along $u$ now writes $-5a$, and pushes the model *away* from looping whenever it's used.

<!-- anim: one column w_j as an arrow that swings from its original position to alpha 1, where its component along u is zero, and alpha 6, where it is minus five times the original -->
<figure><canvas data-anim="flip" style="--height: 181px; --phone-height: 123px" role="img" aria-label="One column of W and its component along u. At alpha 1 the component is removed; at alpha 6 it is reversed and five times as long."></canvas><figcaption><i>Fig. 4.</i> A column <i>w<sub>j</sub></i> as <i>α</i> grows. The bar is its component along <i>u</i>.</figcaption></figure>

Every edited column changes by a multiple of the same vector $u$. So the whole edit is one direction $u$ plus one number per column, $v_j = -\alpha\,(u^\top w_j)$, which is zero for columns left alone. That's a **rank-1** change:

$$\Delta W = u\,v^\top$$

At each token, it adds $(v \cdot h_t)\,u$ to the residual stream: some amount of $u$, set by how active the edited columns are. No other direction changes.

That leaves $v$ to choose: which columns to edit, and how large $\alpha$ should be. Astra worked it out by trial and error, testing each edit on a fresh batch of those training problems:

<figure>
<figcaption><i>Table 2.</i> Accuracy of Astra’s trial edits.</figcaption>

| Edit on layers 15 and 19 | Accuracy |
|---|---:|
| Base model | ~9% |
| Every column, α = 1 | 33% |
| Every column, α = 2 | 43% |
| Every column, α = 3 | 48% |
| Random direction (control) | 12.5% |
| Top 64 columns, α = 6 | 55% |

</figure>

Pushing harder than $\alpha = 1$ helped more, and a random direction did nothing. The final edit used $\alpha = 6$ on only the 64 columns per layer that wrote the most $u$ on looping text.

### Where the time went

The paper released Astra's full logs: every tool call, every forward pass, every note it wrote to itself. Astra had a Python kernel with the weights loaded and a budget of 50 forward passes, each a batched run of the model on training problems or texts of its choosing.

<!-- anim: Astra's run as a chart of four stages over its 15.6 working hours, with a tick for each of its 50 passes and the moment the edit was frozen -->
<figure><canvas data-anim="timeline" style="--height: 152px" role="img" aria-label="Astra's run split into phases: 15 minutes to find the loop direction, about two hours to choose layers, about eight hours to tune the edit, and about six confirming it."></canvas><figcaption><i>Fig. 5.</i> Astra’s run. Each tick in the last row is one forward pass.</figcaption></figure>

The edit was frozen after about 10 hours, and the last 17 passes re-tested it without changing anything.[^timeline] Of those 10 hours, finding $u$ took 15 minutes. Finding $v$ took about 8 hours.



## Choosing v is a linear program

Astra was searching for a $v$ that strongly pushes looping tokens away from $u$ while barely touching productive ones. Since the push at token $t$ is $v \cdot h_t$, linear in $v$, both requirements are linear inequalities.

I labeled tokens from the base model's own traces: **looping** tokens ($R$), deep inside a loop, and **productive** tokens ($P$), well before any loop starts,[^loops] and recorded their activations $h_t$ at layers 15 and 19. Each one becomes a constraint, and the LP picks the $v$ with the smallest L1 norm $\sum_j |v_j|$:

$$
\begin{aligned}
\min_v \quad & \sum_j |v_j| \\
\text{s.t.} \quad & v \cdot h_t \le -\delta && t \in R \quad \text{(at least } \delta \text{ away from } u\text{)} \\
& |v \cdot h_t| \le \varepsilon && t \in P \quad \text{(at most } \varepsilon\text{)}
\end{aligned}
$$

In practice no $v$ satisfies every constraint, so each one gets a penalized slack variable.

Minimizing L1 tends to make $v$ sparse. The L1 ball is a diamond, and when you grow it until it touches the feasible region, it usually touches at a corner, where most coordinates are exactly zero. So the LP picks the columns as well as the amounts.

<!-- anim: the plane of v1 and v2. Four token constraints leave a gray feasible region. A diamond grows from the origin until its corner touches the region where v2 is 0. -->
<figure><canvas data-anim="l1-corner" style="--height: 278px; --phone-height: 189px" role="img" aria-label="Constraints from looping and productive tokens cut out a feasible region. An L1 diamond grows from the origin and first touches that region at a corner, where one coordinate is zero."></canvas><figcaption><i>Fig. 6.</i> The smallest |<i>v</i><sub>1</sub>| + |<i>v</i><sub>2</sub>| that meets every token’s constraint.</figcaption></figure>

To get exactly 8 columns per layer, I kept the 8 with the largest effect and solved again with the rest fixed at zero.[^effect]

That replaces Astra's 8-hour search, including its choice of columns and $\alpha$, with a couple of LP solves. An off-the-shelf solver (HiGHS) took over 20 minutes each on these constraints, so I wrote a GPU solver (PDHG, the algorithm behind PDLP) that gets within 0.2% of its optimum in about a minute.[^pdhg]

<!-- anim: the same chart up to the freeze. The LP's row is done within minutes of the layers being picked, and Astra's row fills for eight more hours. -->
<figure><canvas data-anim="timeline-lp" style="--height: 126px" role="img" aria-label="The same timeline, with two rows for v: about eight hours by Astra, and a couple of one-minute LP solves."></canvas><figcaption><i>Fig. 7.</i> The first ten hours again, with the search for <i>v</i> done by LP.</figcaption></figure>



## Results

I tested two LP edits. Both use Astra's layers. One uses Astra's direction $u$. The other uses a **heuristic direction**: label tokens in the model's own traces as looping or productive with a simple repetition detector, then take the difference of their average residual streams. It's the same recipe Astra used, minus the hand-written texts, so no LLM is involved. I tuned the LP's settings on a separate 128-problem dev set; everything in the chart and table is on data never used for fitting or tuning.

<!-- figure: bars for four models on four benchmarks -->
<figure><canvas data-anim="benchmarks" style="--height: 120px; --phone-height: 256px" role="img" aria-label="Accuracy of the base model, Astra's edit, and the two LP edits on GSM8K test, MATH-500, unseen training problems and IFEval. Both LP edits land within a few points of Astra's edit."></canvas><figcaption><i>Fig. 8.</i> Accuracy in percent. The dashed lines mark the base model.</figcaption></figure>

<figure>
<figcaption><i>Table 3.</i> The LP edits against Astra’s.</figcaption>

| | Changed weights | GSM8K test | MATH-500 | IFEval |
|---|---:|---:|---:|---:|
| Base model | 0 | 14.1 | 7.0 | 22.9 |
| Astra's edit | 130,188 | 68.2 | 50.9 | 61.9 |
| LP, Astra's direction | 16,291 | 69.6 | 51.7 | 59.7 |
| LP, heuristic direction | 16,271 | 65.4 | 47.8 | 60.4 |

</figure>

With Astra's direction, the LP matches Astra's edit on every benchmark, within noise, while changing 8× fewer weights. With the heuristic direction, it gets about 93% of the way there.

A few other things showed up:

- **The search mattered, and the LP replaces it.** On the dev set, reusing Astra's recipe (top 64 columns, $\alpha = 6$) on the heuristic direction without searching again scores 44.5. The LP scores 54.7.
- **Different columns, same fix.** The LP's 8 columns share only 3 (layer 15) and 1 (layer 19) with Astra's 64. Many sparse solutions work; what matters is the total push along $u.$
- **A random direction does nothing.** On the dev set, a random $u$ of the same size scores 10.2, against 10.9 for the base model.



## A steering vector does the same job

An edit can only tell a looping token apart from a productive one through its activations, and a loop isn't recognizable from them until it's well under way.[^probe] So on the dev set, asking the LP to push only on loop-like tokens did no better than pushing on every token.

The LP's 8 columns in layer 15 are active on 89% of tokens, and the push they add barely varies from token to token, so the edit is close to a constant push along $u$. A constant push doesn't need a weight edit. It can be added directly as a **steering vector**, a fixed vector added to the residual stream at every token.

The table below adds the LP edit's average push along $u$ to the unedited model at layers 15 and 19, at three strengths:

<figure>
<figcaption><i>Table 4.</i> Accuracy at three steering strengths.</figcaption>

| Steering strength (× the LP edit's average push) | Dev set | MATH-500 |
|---|---:|---:|
| 0.5× | 51.6 | |
| 1× | 57.8 | 50.8 |
| 2× | 31.2 | |

</figure>

For comparison, on the same runs: the LP edit scores 62.5 on the dev set and 53.2 on MATH-500, Astra's edit 59.4 and 50.0, the base model 10.9 and 7.0. MATH-500 here is one sample per problem.

At 1×, the steering vector recovers essentially the whole fix. The window is narrow: at 0.5× the loops come back, and at 2× they stop but the reasoning falls apart.

<!-- anim: lines from the end of the same problem, with their markup removed, written out at 0.5x, 1x and 2x steering. 0.5x repeats itself and never answers, 1x answers 4, 2x answers 1. -->
<figure><canvas data-anim="dose" style="--height: 227px; --phone-height: 568px" role="img" aria-label="The same problem at three steering strengths: at 0.5× it repeats one line for 32,767 tokens and never answers, at 1× it works the problem and answers 4, and at 2× it drifts into vague text and answers 1."></canvas><figcaption><i>Fig. 9.</i> How one GSM8K problem ends at each steering strength. The right answer is 4.</figcaption></figure>

The only difference is delivery. The LP edit is an ordinary checkpoint; the steering vector needs extra code at inference time.



## Limitations and what's next

This is one model. The LP still relies on Astra for the layers, and the best results use Astra's direction too. The heuristic direction gets most of the way without an LLM, but not all of it.

Loops also turned out to be fixable with a constant push, so the LP's per-token constraints didn't end up mattering much. A behavior that should change some tokens and leave others alone would be a better test of them. Choosing the layers without an agent is the other open piece.

Lastly, this was only tested on removing loops. Many other behaviors, like refusal or sycophancy, can be steered by adding or removing a single direction in the residual stream.[^her] If a behavior can be steered with one direction, choosing how to build it into the weights should be the same LP, but that still needs testing.

Code, edits, and the full write-up are on [GitHub](https://github.com/nathanrs/weight-space-lp).



## Citation

Please cite this work as:

```text
Barry, Nathan. "Can a Linear Program Do Weight-Space Programming?"
nathan.rs (Nov 2026). https://nathan.rs/posts/weight-space-lp.
```

Or use the BibTex citation:

```bibtex
@article{barry2026wslp,
  title   = "Can a Linear Program Do Weight-Space Programming?",
  author  = "Barry, Nathan",
  journal = "nathan.rs",
  year    = "2026",
  month   = "Nov",
  url     = "https://nathan.rs/posts/weight-space-lp"
}
```



[^paper]: Rikiya Takehi, Jayden Teoh, Alex Zhang and Omar Khattab, [*Sparks of Weight-Space Programming*](https://rikiyat.github.io/blog/weight-space-programming/), MIT CSAIL, 2026. The [logs](https://github.com/RikiyaT/lm_understand-logs) are released under CC BY 4.0, and everything about Astra's run in this post comes from them.
[^timeline]: Astra's full run took 158 turns and 20.3 hours, 4.7 of them an outage, which Fig. 5 leaves out. 19 forward passes failed and weren't counted against its budget. The full breakdown is in the [write-up](https://github.com/nathanrs/weight-space-lp/blob/main/docs/WRITEUP.md).
[^loops]: A token counts as repeated if the 16 tokens ending at it already appeared earlier in the answer. A loop starts at the first point after which at least 80% of the remaining tokens are repeats. Looping tokens are repeats at least 64 tokens into a loop. Productive tokens come at least 256 tokens before it, or anywhere in an answer that finished.
[^effect]: Each column is ranked by $|v_j|$ times the standard deviation of $h_j$, roughly how much it adds along $u$ at a typical token.
[^pdhg]: PDHG (primal-dual hybrid gradient) only needs matrix-vector products, so all the token constraints fit on the GPU at once, and it returns an exactly sparse $v$.
[^probe]: A linear probe on layer 15's activations can tell looping tokens from productive ones once a loop is under way (AUC 0.93), but much less well at the point where it starts (0.73).
[^her]: Or whether you can make it [sound like her](https://x.com/jasonzhang10/status/2115447069574054323).
