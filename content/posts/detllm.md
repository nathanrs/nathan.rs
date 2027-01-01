---
title: "Eliminating Nondeterminism in LLM Inference via Integer-Only Arithmetic"
date: 2026-11-12T11:06:41-08:00
tags: ["Systems & Performance"]
featured: true
hero: "/js/detllm.js"
heroHeight: 278px
heroPhoneHeight: 580px
---

A while back, Thinking Machines published [Defeating Nondeterminism in LLM Inference](https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/), which explained why greedy decoding isn't deterministic in production. In theory, at temperature 0 a model always picks its single most likely next token, so the same prompt gives the same answer every time. In practice, when they sent one prompt 1,000 times, they got 80 different answers.[^tm]

The problem is that **floating-point addition is not associative**. $(a + b) + c$ and $a + (b + c)$ can round differently. A GPU sums thousands of numbers for every token, and the order it sums them in depends on things like how many other requests are in the batch. Change the order, change the rounding, and occasionally change which token wins.

Their fix was to pin the order: rewrite the kernels so that a given GPU always adds numbers in the same order, no matter what else is in the batch. That works, but only on that GPU with those kernels. An H100 and an A100 use different matrix-multiply kernels, a CPU uses different instructions entirely, and each one rounds its own way. Run the same model on all three and you still get three different answers.

I always wondered, *what if we just didn't use floats?* Integer addition is exact, so the order can't matter. If every operation in the model used integers, the output should be bit-identical everywhere: any batch size, any GPU, any CPU, any vendor.

Eventually I found time to build [DetLLM](https://github.com/nathanrs/detllm) during a SpaceXAI hackathon. In this post I'll walk through why LLM inference is nondeterministic, why integers fix it, and how to run every part of an LLM (matmuls, softmax, normalization, rotary embeddings) without a single floating-point operation.

> *This work was presented at the [ML for Systems](https://openreview.net/forum?id=qZ9aVMCui6) and [On-Device Intelligence](https://openreview.net/forum?id=yCJPh9NkW1) workshops at NeurIPS 2026. Read the paper [here](https://openreview.net/forum?id=qZ9aVMCui6).*

The animation above is the whole result. The same prompt runs in nine configurations across three machines; the fp16 runs drift apart from the first token, and at step 457 one of them forks onto different text. The integer runs never move.



## Why are GPUs not deterministic?

### Every float addition rounds

A floating-point number stores a fixed number of significant digits and a separate exponent. When you add two numbers with very different exponents, the small one has to be shifted to line up with the big one, and the digits that fall off the end are gone. Every addition rounds. The consequence is that $(a + b) + c$ is not always equal to $a + (b + c)$:

```python
>>> (0.1 + 1e20) - 1e20
0.0
>>> 0.1 + (1e20 - 1e20)
0.1
```

An LLM's forward pass is mostly sums: every matmul, softmax, and layer norm adds up long lists of numbers, rounding at each step. The order of those additions is up to the kernel. Below, the same eight fp32 values are summed two ways: left to right, and as two halves combined (what a "split-K" matmul kernel does).[^contrived]

<!-- anim: two devices, two reduction orders, fp32 -->
<figure><canvas data-anim="float-order" style="--height: 286px" role="img" aria-label="The same eight fp32 numbers summed in two orders: left to right gives 0.75, and as two halves combined gives 2. The exact sum is 4.75. Each sum updates as a number is added, and is marked once rounding has made it inexact."></canvas><figcaption><i>Fig. 1.</i> Eight fp32 numbers, added in two orders. Solid sums are inexact. The true total is 4.75.</figcaption></figure>

### Why kernels don't always add in the same order

The natural guess is that GPU threads finish in a random order, so the sum lands in a random order. That can happen with atomic adds, but it's mostly not what goes on in an LLM forward pass. Run the same matmul on the same inputs a thousand times and you get the same bits a thousand times. Most inference kernels are run-to-run deterministic.

What they aren't is **batch invariant**. cuBLAS doesn't have one matmul kernel; it has a catalog, and it picks one based on the problem's shape. A small batch can't keep every streaming multiprocessor busy, so the library splits the reduction into chunks and sums them separately. A big batch has enough rows to go around, so each row is reduced in one pass. Your row is the same either way. The order it gets added in is not.

<!-- anim: batch size changes the kernel, which changes your row's reduction order -->
<figure><canvas data-anim="batch-variance" style="--height: 430px" role="img" aria-label="A request is one row of a batched matmul. In a batch of 1 the row is split in four and sums to 3.75, in a batch of 4 it is split in two and sums to 2, and in a batch of 8 it is added in one pass and sums to 0.75."></canvas><figcaption><i>Fig. 2.</i> The same row in three batch sizes.</figcaption></figure>

On a serving endpoint, batch size depends on how many other people are sending requests at that moment. So your output depends on traffic you can't see or control. Batch size isn't the only cause, either. Prefill processes your whole prompt in one big matmul while decode handles one token at a time, so the same tokens go through different kernels. And if the KV cache is split into chunks differently, attention gets summed in a different order.[^tm-axes]

### Across devices, there is no shared order

On a single GPU, the problem is solved. Thinking Machines' **batch-invariant kernels** fix every reduction's order regardless of batch size or chunking, at about a 20% matmul slowdown, and all 1,000 of their completions came back identical.[^tm-rl]

Across devices, there's nothing to pin. An A100 and an H100 have different tensor cores, accumulation widths, and kernel catalogs, and a CPU doesn't do fp16 math like a tensor core at all. PyTorch's [reproducibility notes](https://docs.pytorch.org/docs/stable/notes/randomness.html) promise nothing across platforms. Reproducible floating-point libraries try to close the gap,[^repro] but only if every kernel on every platform is written to their standard.

## What if we don't use floats at all?

Integer addition is associative. It is also commutative. $(a + b) + c = a + (b + c)$ holds for every $a$, $b$, $c$ as long as you do not overflow, and overflow is something you can bound ahead of time. That means every reduction, in any order, on any correct hardware, yields the same bits. Here are the same eight values as before, scaled by 4 so they are integers, going through the same two devices.

<!-- anim: the same two orders on integers -->
<figure><canvas data-anim="int-order" style="--height: 286px" role="img" aria-label="The same two orders applied to integers. Every partial sum is exact, and both orders give 19."></canvas><figcaption><i>Fig. 3.</i> The same numbers as integers.</figcaption></figure>

With integers, determinism comes from the arithmetic itself. You don't need special kernels or a pinned order, and two vendors only have to agree that integer multiply-add is exact.

But int8 inference already exists (SmoothQuant, LLM.int8, OmniQuant), and it isn't deterministic across hardware. That's because it's **simulated quantization**: matmuls run in int8, but everything between them (softmax, RMSNorm, SwiGLU, rotary embeddings) drops back to float. Every one of those float steps is a place for reduction order to leak back in.

<!-- anim: integer storage is not integer arithmetic -->
<figure><canvas data-anim="pipeline" style="--height: 172px; --phone-height: 380px" role="img" aria-label="Two pipelines. A typical int8 model runs its matmuls in integers but RMSNorm, softmax and SwiGLU in float. DetLLM runs every step in integers."></canvas><figcaption><i>Fig. 4.</i> Integer and float steps in a forward pass.</figcaption></figure>

Integer *storage* is not integer *arithmetic*. One float step anywhere breaks it, so the entire forward pass has to be integers, from input ids to logits.



## DetLLM

DetLLM runs Qwen3-0.6B with exact integer arithmetic for every operation between the input ids and the int32 logits: every matmul, normalization, activation, softmax, and rotary embedding. The integer operators come from [I-LLM](https://arxiv.org/abs/2405.17849), part of a line of work (I-BERT, I-ViT, I-LLM) on integer-only transformers for edge hardware that cared about efficiency, not determinism.[^illm] At 8 bits it needs no fine-tuning, just a calibration pass and two closed-form smoothing tricks.[^qk] The pieces that matter:

**Dyadic scales.** Every tensor carries a scale $m / 2^k$, with an integer mantissa $m$ and shift $k$, so rescaling is an integer multiply and a shift with one fixed rounding rule. Exp, softmax, RMSNorm, and SwiGLU are shift-based integer algorithms on these values, and RoPE uses precomputed int16 sine and cosine tables.

**Batch invariance by construction.** Each token's activations are quantized from that token's own values, so its bits can't depend on the rest of the batch, with no special kernels needed. The exception is the KV cache, where a per-token scale would land inside the softmax or the probs·V sum, so K and V use fixed scales calibrated offline. A cached value is quantized once and never again, so prefill and decode see the same bits.

**One hardware-specific function.** Only the int8 × int8 → int32 matmul dispatches on hardware (`torch._int_mm` on CUDA, a plain int32 matmul on CPU). Since integer accumulation is exact, matching across devices comes down to whether that matmul returns exact results, which the tests check. A `TorchDispatchMode` guard turns any float tensor in the forward pass into an error, and argmax breaks ties toward the lowest token id instead of trusting the backend.



## One prompt, nine configurations, one hash

The demo takes the first 64 tokens of Sonnet 18, greedy-generates 512 more, and chain-hashes the logits at every step. Each configuration targets a different source of nondeterminism: batch 1; batch 8, with seven random prompts sharing the batch; a prefill split in half, with the second half fed one token at a time; and a pure-CPU backend with no cuBLAS, Triton, or CUDA graphs. They run on three machines: an A100 server, an H100 server, and a MacBook.

<figure>
<figcaption><i>Table 1.</i> Hash of every step’s logits.</figcaption>

| device | configuration | int8 hash | fp16 hash |
|---|---|---|---|
| NVIDIA A100 | batch 1 | `64430dd985f8` | `af3ffdc1592d` |
| NVIDIA A100 | batch 8, 7 random co-prompts | `64430dd985f8` | `12cf67ceecbb` |
| NVIDIA A100 | split prefill + token-by-token | `64430dd985f8` | `229b14ee3995` |
| NVIDIA H100 | batch 1 | `64430dd985f8` | `88b7a5544ac5` |
| NVIDIA H100 | batch 8, 7 random co-prompts | `64430dd985f8` | `b1a5a93c743d` |
| NVIDIA H100 | split prefill + token-by-token | `64430dd985f8` | `246e001ebbfd` |
| AMD EPYC 7J13 (CPU) | batch 1 | `64430dd985f8` | `02880fd41404` |
| Intel Xeon 8480+ (CPU) | batch 1 | `64430dd985f8` | `22af55b4f422` |
| Apple M1 Pro (CPU) | batch 1 | `64430dd985f8` | `54ed3db507f9` |
| | | **1 unique hash** | **9 unique hashes** |

</figure>

Nine integer runs, one hash. Nine fp16 runs, nine hashes, every pair disagreeing from the first token. Four vendors and three instruction sets produce bit-identical logits, with nothing tuned per platform. The arithmetic has no freedom left to disagree.[^suite]

### Divergent logits, matching tokens

There's a twist in the fp16 column. The demo also hashes the generated *token ids*, and eight of the nine fp16 runs produce the same 512 tokens despite disagreeing on the logits at every step. Greedy decoding is an argmax, and an argmax ignores any perturbation smaller than the gap between the top two candidates. On this prompt, batch composition shifts the step-0 logits by at most 0.094, while the top-two gap is 2.66, a 28× cushion.

<!-- anim: argmax cushion vs near tie -->
<figure><canvas data-anim="margin" style="--height: 134px; --phone-height: 292px" role="img" aria-label="The top two tokens at two steps, on the A100 and the M1 Pro. At the first token, there leads thus by 67% to 5% on both. At step 457, introduces leads is by half a percent on the A100 and is picked. On the M1 Pro the two are exactly equal and is gets picked."></canvas><figcaption><i>Fig. 5.</i> The top two tokens at two steps in fp16. The shaded one is picked.</figcaption></figure>

That cushion is unusually generous. Most steps are much closer: 45 of the 512 have a top-two gap under 0.5. At step 457, *" introduces"* leads *" is"* by just 0.03 on the A100. On the M1 Pro the two land in an exact tie, the argmax picks the lower token id, *" is"*, and the text forks:

> **A100:** The first line *introduces* the question…
>
> **M1 Pro:** The first line *is* "Shall I compare thee to a summer's day?"…

Every generated token is another chance for a near tie, so the longer the generation, the more likely it forks.



## Perplexity and speed

Accuracy holds up. WikiText2 perplexity is 20.72 against 20.95 for fp16, and C4 is 0.4% worse.

<figure>
<figcaption><i>Table 2.</i> Perplexity. Lower is better.</figcaption>

| | WikiText2 (A100) | WikiText2 (H100) | C4 |
|---|---:|---:|---:|
| fp16 | 20.9549 | 20.9552 | 31.5696 |
| int8 (DetLLM) | **20.7170** | **20.7170** | 31.6966 |

</figure>

Speed took more work. The fp16 baseline runs on heavily optimized kernels like cuBLAS and FlashAttention. Integer inference has almost nothing: PyTorch ships an int8 matmul and that's it, so softmax, RMSNorm, SwiGLU, and attention had to be hand-built out of small integer ops. After fusing the integer ops, adding CUDA graphs, and writing a fused Triton attention kernel, decode went from 0.8 tokens per second to 106.

<figure>
<figcaption><i>Table 3.</i> Decode speed, in tokens per second.</figcaption>

| | fp16 eager[^fp16] | int8 eager | int8 compiled | int8 final |
|---|---:|---:|---:|---:|
| A100, batch 1 | 29.3 | 0.8 | 5.6 | **106.3** |
| A100, batch 8 | 233.8 | 5.5 | 42.9 | **783.3** |
| H100, batch 1 | 19.5 | 2.8 | 5.8 | **73.8** |
| H100, batch 8 | 157.9 | 22.3 | 43.4 | **566.7** |

</figure>

## Limitations and what's next

It's a proof of concept, but I was surprised how well it held up: perplexity is on par with fp16, and with enough kernel work, decode isn't stuck at eager speeds. Larger models, other architectures, integer sampling, prefill speed, and phone or NPU hardware are all open, and there are probably plenty of tricks left on the kernel side.

The guarantee is tied to one prepared artifact, since the float-to-int conversion isn't itself reproducible. Code's on [GitHub](https://github.com/nathanrs/detllm) if you want to try it. Run the int8 configuration anywhere and you should get `64430dd985f8`. If you don't, let me know.



## Citation

Please cite this work as:

```text
Barry, Nathan. "Eliminating Nondeterminism in LLM Inference via Integer-Only Arithmetic".
NeurIPS 2026 Workshop on ML for Systems. https://openreview.net/forum?id=qZ9aVMCui6
```

Or use the BibTex citation:

```bibtex
@inproceedings{barry2026detllm,
  title     = "Eliminating Nondeterminism in LLM Inference via Integer-Only Arithmetic",
  author    = "Barry, Nathan",
  booktitle = "NeurIPS 2026 Workshop on ML for Systems",
  year      = "2026",
  url       = "https://openreview.net/forum?id=qZ9aVMCui6"
}
```



[^tm]: Horace He et al., [*Defeating Nondeterminism in LLM Inference*](https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/), Thinking Machines Lab, 2025. The first half of this post leans heavily on their diagnosis, which is the clearest explanation of the problem I have read.
[^contrived]: The magnitudes are contrived so the rounding is visible in eight adds instead of eight million. $2^{24}$ is where fp32 runs out of integer precision, so $2^{24} + 1$ rounds back to $2^{24}$. Every partial sum shown is a genuine `Math.fround` result; nothing is faked.
[^tm-axes]: Thinking Machines work through the attention case in detail: a KV cache of 80 tokens plus 48 new ones gets reduced in five blocks of 32, while the same 128 tokens processed at once get reduced in four, which changes the order.
[^tm-rl]: The same post shows why this matters beyond reproducibility: with a bitwise-identical sampler and trainer, RL becomes truly on-policy, and the KL divergence between the two drops to exactly zero.
[^repro]: ReproBLAS makes summation order-independent under IEEE-754 assumptions, and RepOps (from the Verde paper) fixes the order of every floating-point operation across supported hardware. Both keep the float model, which integer execution does not; in exchange, every kernel on every platform has to implement the reproducible operators.
[^illm]: Batch invariance, prefill/decode invariance, and cross-device bit-exactness are not claims anywhere in that literature. To my knowledge DetLLM is the first pipeline built and verified end-to-end for all of them at once.
[^qk]: Error attribution found that int8 quantization of $QK^\top$ was the dominant error source: after QK-Norm and RoPE, the per-channel ranges of the keys span about 85×, so the median channel was getting 1.5 of its 127 int8 levels. Rescaling keys per channel and applying the inverse to the queries fixes this and cancels exactly in the dot product, taking perplexity from 44.9 to 25.2 on the ablation subset. I-LLM's 7-bit attention probabilities cost another 2 points of perplexity; DetLLM uses 15-bit probabilities computed exactly as two int8 GEMMs.
[^suite]: Behind the table is a zero-tolerance test suite: ten repeated runs, a prompt alone versus padded into batches of 2, 8, and 32 with random co-prompts, prefill versus token-by-token compared at every position, CUDA versus CPU reference, and a 4k-token context through all of the above. Every check compares token ids and the full int32 logits for exact equality. All 79 tests pass on both GPU machines.
[^fp16]: Not an apples-to-apples comparison. The fp16 baseline has no compile or CUDA graphs, and int8 has no FlashAttention-style kernel for prefill, which still runs at about 0.13× fp16.
