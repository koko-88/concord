requirments:
R1	Connect to Concord خلال 10 ثوانٍ كحد أقصى.
R2	اكتشاف الـCoding Agents المحددة، البرامج المفتوحة، المشاريع المفتوحة فعليًا، والـSessions الموجودة لكل مشروع، بدون Model Calls.
R3	إعادة استخدام نفس الـSession والموديل عند وجود Session للمشروع. عند عدم وجود Session مرتبطة بالمشروع، افتح Session على المشروع المحدد تلقائيًا باستخدام الموديل المختار بالفعل. لا تغيّر الموديل أو تغلق Sessions لمشاريع أخرى.
R4	إصلاح وإعادة توصيل Listeners وControllers.
R6	إرسال واستقبال الرسائل عبر Concord.
R7	عدم إعادة تشغيل البرامج إلا بعد فشل Recovery.
R8	طيب وجود حل scalable عشان ما نفضلش كل شوية نبعت في health check ونعمل tool calling على الفاضي عشان ال limits. الهدف اللي أنا بعمله أصلاً ده عشان ال limits بتاعت حضرتك تبقى أنت 
R9	عند اختيار المستخدم مشروعًا للعمل عليه، اكتشف تلقائيًا ما إذا كان كل Agent فاتح المشروع الصحيح. استأنف Session المشروع الموجودة أو افتح المشروع/Session تلقائيًا إذا لم تكن مفتوحة؛ لا تطلب من المستخدم فتح البرامج يدويًا كخطوة روتينية. تحقّق بعد ذلك من هوية المشروع والـSession ومن وجود Receiver قابل للوصول عبر Concord.

## User Flow

```text
User: Connect to Concord
          ↓
Discover configured agents, running apps, open workspaces & existing sessions (بدون Model Calls)
          ↓
Resume/open the selected project automatically for each agent if needed (same model; reuse existing session)
          ↓
Repair listeners / controllers / reconnect
          ↓
Connection report within 10 seconds
          ↓
Codex starts normal reasoning
          ↓
Codex delegates through Concord
          ↓
Other agents execute and return responses
          ↓
┌──→ Codex reviews and integrates results
│         ↓
│    Desired result achieved?
│      ├── [YES] ──→ Return final result to user
│      │
│      └── [NO]  ──→ Codex sends feedback / questions via Concord
│                           ↓
│                    Other agents reply / revise / re-execute
│                           │
└───────────────────────────┘ (repeat until desired result)
```