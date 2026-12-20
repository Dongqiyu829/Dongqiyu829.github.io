# Qiyu Dong — Personal Website

[Homepage](https://dongqiyu829.github.io/) · [CV](assets/Qiyu_Dong_CV_AIMed.pdf) · [Site guide](https://dongqiyu829.github.io/#ask) · [Course notes](https://dongqiyu829.github.io/learn/ask/) · [Chat](https://dongqiyu829.github.io/chat/) · [Assistant project](https://dongqiyu829.github.io/projects/assistant/)

This GitHub Pages site presents my projects, course notes and CV. The guide can search public material and run calculations in the browser. Visitors can opt into online answers or open the separate chat page for follow-up questions.

## Assistant overview

| Entry point | What happens |
| --- | --- |
| [Homepage guide](https://dongqiyu829.github.io/#ask) | Search and calculations start in the browser. Basic profile questions stay local. With AI enabled, eligible calculations and written replies use `/v1/chat` without earlier homepage conversations. |
| [Course Q&A](https://dongqiyu829.github.io/learn/ask/) | Search retrieves public notes. Optional explanations, quizzes and supported single-source questions use `/v1/explain`. |
| [Chat](https://dongqiyu829.github.io/chat/) | Online messages use `/v1/chat`. A verified station can answer follow-ups or run a supported calculator. The relay can fall back to cloud generation when the station is unavailable. |

The station runs Qwen3.5 4B (Q8_0) on demand. Packing and reduced Jones polynomials use dedicated programs. A station response alone does not prove that a language model ran. The [project walkthrough](projects/assistant/index.html) includes examples and an offline simulation.

## Check the math

The [interactive lab](https://dongqiyu829.github.io/projects/assistant/lab/) independently checks recorded outputs from both calculators. Change the dimensions of a container, isolate a layer, mirror a braid, or test a stabilization. All checks run in the browser without using a chat request.

The December 20 study covers 364 equal-cube layouts, 72 braid words and [84 four-piece tilings](https://dongqiyu829.github.io/projects/assistant/lab/#mixed). Its [method and offline tests](projects/assistant/lab/README.md) separate calculator output, mathematical checks and one-off website observations. The client uses explicit rules to select these calculators. The lab does not measure model tool selection.

## Maintainer handoff · 维护交接

接手时先核对 GitHub `main` 的最新提交。2026-12-20 新增中英文交互实验页、复算数据和测试，并更新首页、助手介绍与 CV。实验页独立运行，不改变网站问答协议。2026-12-17 的[计算器接入](https://github.com/Dongqiyu829/Dongqiyu829.github.io/commit/9ceccaf26bdcc9d6b0a4687c72112b0e2a2241c7)和[项目介绍与 CV 更新](https://github.com/Dongqiyu829/Dongqiyu829.github.io/commit/db8579590197225e5098c0d982aa080027975dad)已发布。下列文档记录当时的验证结果。判断设备当前是否在线，需要重新检查连接、自检和实际响应来源。

- [首页与课程问答](.github/course-qa/README.md) covers sample inputs, browser calculations, data versions and regression tests.
- [服务与节点](.github/coach/README.md) describes request routing, quotas, calculator limits, fallback and production checks.

Keep credentials, pairing material, private machine details and conversation logs out of this repository.

## Editing and publishing

- Edit [index.html](index.html) and [styles.css](styles.css) for the homepage. Keep the [assistant description](projects/assistant/index.html) and [CV](assets/Qiyu_Dong_CV_AIMed.pdf) consistent when project results change.
- For changes to the guide or calculators, run the [frontend checks](.github/course-qa/README.md) and review the [service contract](.github/coach/README.md).
- Publish the static site from `main` and `/ (root)` under **Settings → Pages → Deploy from a branch**. Check the changed pages after deployment. The Worker and the station client have separate release steps.
