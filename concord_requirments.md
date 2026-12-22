# Concord Requirements

## Requirements

| ID | Requirement |
| --- | --- |
| R1 | Connect to Concord خلال 10 ثوانٍ كحد أقصى. ده معيار أداء Production. قِس زمن الاتصال الفعلي، وإذا لم يصبح كل Agent مختار جاهزًا خلال المهلة، اعرض الحالة الحقيقية للمستخدم ولا تعتبر الاتصال الكامل ناجحًا. |
| R2 | اكتشاف الـCoding Agents المحددة، والبرامج المفتوحة، والمشاريع المفتوحة فعليًا، والـSessions الموجودة لكل مشروع، بدون Model Calls. |
| R3 | اعرض الـSessions المكتشفة للمشروع على المستخدم، وهو يحدد الـSession الموجودة التي يريد استخدامها أو يطلب Session جديدة. استخدم الـSession والموديل المختارين بالفعل. لو اختار Session جديدة، افتحها في تطبيق الـCoding Agent الأصلي على المشروع المحدد. تغيير الموديل يحتاج موافقة المستخدم. حافظ على Sessions المشاريع الأخرى. |
| R4 | إصلاح وإعادة توصيل Listeners وControllers مع الحفاظ على هوية الـSession والمشروع والموديل المختار. |
| R6 | إرسال المهام والأسئلة والـFeedback واستقبال الردود والنتائج عبر Concord، مع ربط كل رسالة بردها والـAgent والـSession الصحيحة. |
| R7 | عدم إعادة تشغيل البرامج إلا بعد فشل Recovery. إذا احتاج الحل إغلاق البرنامج الشغال، اعرض المشكلة للمستخدم ليغلقه بنفسه، مع مراعاة أي Sessions أو مهام أخرى شغالة. بعد إغلاقه، افتح البرنامج واتصل به تلقائيًا لاستكمال المهمة. |
| R8 | الحل يكون Scalable وقابل لإضافة Coding Agents وموديلات جديدة. متابعة الاتصال والـHealth والـLifecycle تتم في الخلفية عن طريق أحداث التطبيق أو آليات محلية عند الحاجة، بدون Model Calls أو Tool Calls دورية من Codex لمجرد المتابعة. يُسمح بـModel Call واحدة أثناء الإعداد الأول للـListener إذا ثبتت ضرورتها. |
| R9 | عند اختيار المستخدم مشروعًا للعمل عليه، اكتشف تلقائيًا هل كل Agent فاتح المشروع الصحيح. افتح التطبيق والمشروع تلقائيًا عند الحاجة، واستأنف الـSession التي اختارها المستخدم أو افتح الـSession الجديدة التي طلبها. تحقّق بعدها من هوية المشروع والـSession والموديل ومن وجود Receiver قابل للوصول عبر Concord. |
| R10 | الـSession تكون محادثة فعلية في تطبيق الـCoding Agent الأصلي. يستطيع المستخدم رؤيتها وفتحها ومتابعة الرسائل والمهام والتنفيذ والردود والنتائج التي تتم فيها. ينطبق ذلك على الـSessions الموجودة والجديدة. |
| R11 | Codex هو الـLead Agent والـReviewer. الـImplementation تُسند للـCoding Agents الأخرى. الـResearch تُسند إليهم افتراضيًا؛ إذا طلب المستخدم من Codex تحديدًا أن يعمل Research، يقوم به Codex. يراجع Codex الأدلة والنتائج ويرسل المهام الناقصة أو غير الصحيحة لنفس الـAgent للتصحيح حتى يتحقق المطلوب. |
| R12 | عند نفاد الـQuota أو عدم توفر الموديل أو الـAgent، اعرض السبب والاختيارات المتاحة التي أمكن التحقق منها على المستخدم. يقرر المستخدم هل يغير الموديل داخل نفس الـAgent، أو ينقل المهمة لـAgent آخر، أو يسمح لـCodex بتنفيذها بنفسه كاستثناء. عند عدم اتصال أي Agent مختار، أبلغ المستخدم واطلب قراره بشأن المتابعة. لا تغيّر الموديل أو تعيد توزيع المهمة تلقائيًا. |

## Agreed implementation direction

- تطوير Concord الحالي واستخدام الـNative APIs والـSDKs والـExtensions والـPlugins والـLocal APIs والـBridges الجاهزة حيث تحقق المتطلبات.
- استخدام Windows UI Automation عند الحاجة للتحكم في البرنامج الأصلي والـSession التي اختارها المستخدم.
- كل Coding Agent له Adapter يحقق نفس تعاقد الاكتشاف والاتصال والإرسال والاستقبال والـRecovery. إضافة Agents مستقبلية تكون قابلة للتوسع.
- إثبات WorkBuddy وCursor عمليًا أولًا على التطبيق الفعلي، ثم استكمال OpenCode وCline. اعتماد المسار التقني يعتمد على أدلة التحقق من المتطلبات والـUser Flow.

## User Flow

```text
User: Select project / team and connect to Concord
          ↓
Discover configured agents, running apps, open workspaces & existing sessions (بدون Model Calls)
          ↓
User selects an existing session or requests a new native session
          ↓
Automatically open apps/project as needed and resume/create the owner-selected native sessions (same selected model)
          ↓
Repair listeners / controllers / reconnect
          ↓
Verify project, session, model and live receiver; report connection within 10 seconds
          ↓
If any agent or model is unavailable, inform the user and obtain their decision
          ↓
Codex starts normal reasoning
          ↓
Codex delegates implementation and default research through Concord
          ↓
Other agents execute in their visible native sessions and return responses through Concord
          ↓
┌──→ Codex reviews results against the requested outcome and actual evidence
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
