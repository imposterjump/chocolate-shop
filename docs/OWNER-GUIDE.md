# Guide for the owner

How to run the shop, in plain words. English first, [Arabic below](#دليل-إدارة-المتجر). Words in **bold** are the words on the screen.

*Places for pictures are marked with [Picture]. They are taken when the shop has its new look. The Arabic has not been read by a native speaker yet (P6-07).*

**Contents:** [Signing in](#signing-in) · [An order arrives](#an-order-arrives) · [Something changes](#something-changes-with-an-order) · [Chocolates](#chocolates) · [Stock](#stock) · [Opening times and branches](#opening-times-delivery-and-branches) · [Codes](#discount-codes) · [Clients](#clients) · [Team](#team) · [Figures](#figures-and-excel) · [Photos](#taking-photos) · [Something is broken](#when-something-is-broken)

---

## Signing in

Open the address of the shop with `/admin` behind it and sign in with your email and password. After 30 days you sign in again. **Forgot password?** sends you a link that works for 24 hours.

**Before the shop opens:** in **Settings**, **The shop**, type your real **Phone**, **WhatsApp** and **Email for new orders**. The ones that stand there at the beginning are invented: customers would call a number that does not exist, and the emails about new orders would reach nobody.

**On every device that should tell you about orders**, open **Settings**, then **You and this device**:

- **Notify this device** tells you wherever you are, also when the phone is in your pocket. On an iPhone first tap Share, then "Add to Home Screen". Open it from there, sign in once more, and switch it on.
- **Sound for new orders** is for a screen that stands in the shop. It sounds only while the page **Orders** is open in front. You hear it once now, so that you know it. After the page was loaded again, tap it once anywhere: browsers stay silent before that.

[Picture: You and this device]

## An order arrives

Open **Orders**. What has to be made next stands on top. Open the order. The large button at the lower edge is the next step:

| Press | When | The customer |
|---|---|---|
| **Start preparing** | You begin. From now on the customer cannot cancel any more | hears nothing |
| **Send out** | The driver leaves | gets a message |
| **Mark as delivered** | The driver has handed it over, and has the cash if it was not paid by card | gets a message |

**For a pickup** the last two are **Mark as ready** and **Mark as picked up**. The customer is told when it is ready. When somebody comes, ask for the **number** and for the **name on the order**. The number alone can be overheard. The name is the customer's: somebody else may come for them. *[The shop tells customers that the number is enough. Not decided yet, before opening]*

**"Waiting for payment" has no large button.** The customer is still paying by card. Do not start making it. After 30 minutes without payment the order cancels itself, and its boxes are for sale again. If you move it on with **Change status**, it becomes a cash order.

**Collect in cash** says how much the driver or the branch has to take. "Paid by card. Nothing to collect." means exactly that.

**What to make** lists everything for one day: how many boxes of each, and every name in chocolate. **Print** on an order makes the slip for the box. The slip never says what the chocolates cost, because it may lie beside a gift. Only when cash has to be collected, the amount stands on it.

[Picture: an order with its next step]

## Something changes with an order

| What happened | What you do |
|---|---|
| You pressed the wrong step | **Change status**, choose the right one. Back from "On the way" or "Delivered", for a pickup from "Ready for pickup" or "Picked up", it asks for a time. Decide whether to **Tell the customer**. A message that has gone out cannot be taken back |
| The customer calls about a new time, address or phone number | **Edit details**, for another time switch on **New time** |
| The driver found nobody | Call the customer, then **Edit details**, **New time**. This works while the order is on its way |
| The customer wants other boxes, or pickup instead of delivery | This cannot be changed in an order. Cancel it and ask the customer to order again. The new order needs the hours ahead once more, so first look with them which time they would get |
| The customer calls to cancel | **Cancel order**. It asks once. The boxes go back into stock by themselves, **also one with a name in chocolate, or one that is with the driver**. What you cannot sell any more, take off again in **Stock** |
| A delivered order comes back | First **Change status** to "On the way", for a pickup to "Ready for pickup". Choose any time and **switch Tell the customer off**, otherwise they read that their order is coming. Then **Cancel order**, give the money back, and correct the number in **Stock** |
| It was paid by card and is cancelled | Give the money back on the page of your payment provider **first**. Then press **Mark as given back** on the order. The shop only writes it down, it does not move the money. Until then the order stands under **Needs attention**. Cash you give back yourself, there is nothing to press |
| **A customer says that no email came** | The shop cannot see this by itself: a letter to a wrong address is taken like any other, so the dashboard stays silent. Call the customer and read the address to them. If it is wrong, correct it with **Edit details**. Then press **Send again**. The email "We have your order" can be sent again until the order is delivered or cancelled |
| **The dashboard says that an email was not sent** | Usually the mail service did not answer for a moment. Open the order and press **Send again**. If it fails once more, compare the address with the customer. If it happens with every order, call the person who looks after the server |
| The customer calls and you need the order | Type any part of it into the search: number, name, phone, area. A few letters or digits are enough. If nothing is found, type less of it |

A cancelled order can be brought back with **Change status**, as long as the chocolates are still there. **Was it paid by card, and has the money gone back?** Then press **Mark as given back** first. The order comes back as one that is paid in cash. If you forget it, the shop believes that it is paid, and nobody collects the money.

## Chocolates

**A new chocolate, from the photo to the landing page.** The steps follow the page from top to bottom:

1. **Chocolates**, then **Add a chocolate**.
2. **Add photos.** The first one is the cover. For the landing page it needs **no background** ([photos](#taking-photos)). Tap each photo and write in both languages what it shows: people who cannot see hear these words.
3. Choose the **Moving background** that fits the taste.
4. Name and one sentence, in English and in Arabic.
5. Price, how many are **In stock**, and **Warn at**. From this number down the dashboard reminds you, **and customers read "Only 4 boxes left"**. So keep it low.
6. **Visible in the shop.** The page tells you when a name, a sentence, the price or the photo is missing. Until then you can save it hidden. **It cannot tell you that an allergen is missing**, see step 9.
7. **Place on the landing page**, 1 to 4, if it should take turns there. If another chocolate has that place, it leaves the landing page. If yours had a place already, the two swap.
8. **A name can be written in chocolate.** Switch it on if you can do that with this box. It is off for a new one.
9. Tick everything it **Contains**. Customers with allergies rely on it, and nothing warns you if you forget one, so check it against the recipe each time. Then **Best within (weeks)**.
10. **Save.**

**Change a price:** open the chocolate, type it, **Save**. Orders that were placed before keep their old price. With an **Old price** the shop shows it crossed out.

**Replace one photo:** open the chocolate, tap the photo, **Replace**, **Save**. All others stay.

**Take one out of the shop:** switch **Visible in the shop** off, or press **Remove this chocolate** at the end of the page. Old orders keep it. To bring it back: **Show removed chocolates**, **Restore**. It is hidden then and has no place on the landing page, so open it and switch **Visible in the shop** on.

[Picture: one chocolate with its photos]

## Stock

**Stock** shows all numbers on one page. Change them and press **Save** once. Every order takes its boxes out by itself, a cancelled one puts them back. At 0 the shop says "Sold out".

**The number says what can still be sold, not what lies on your shelf.** The boxes of all open orders are already taken off, also of those that are due in three weeks. So do not type what you count, otherwise you sell the same boxes twice. Add only boxes that no order is waiting for. The page shows 5, you have made 10, and 4 of them are for orders under **What to make**: type 11.

**You took an order by phone?** The admin has no form for it. Write it down, and take its boxes off here.

If orders come in while you type, the shop corrects your number by what was sold. You see it in the row.

## Opening times, delivery and branches

All of this stands in **Settings**, **The shop**. Press **Save** at the end.

| You want to | Do |
|---|---|
| Stop for a while | **Pause new orders**. People can look around but not order. Orders that exist are not touched. Do not forget to switch it off, the dashboard reminds you |
| Close on one day | **Closed days**, **Add a day**. Orders that are already due on it stay, and you see how many there are. There is no switch for "every Friday": add each date |
| Change the hours | **Times of day**: open a line and change it, or **Add a time**. They hold for delivery and for pickup. Orders that exist keep their time |
| Need more time to prepare | **Hours ahead**. 24 means: never earlier than 24 hours after ordering. **It stands there twice**, under **Delivery** and under **Pickup**: change both |
| Limit how many deliveries you can do | **Times of day**, **Deliveries per time**. Pickups do not count |
| Change the delivery fee | **Fee (AED)**, and **Free from (boxes)** |
| Open or close a branch for pickup | Open the branch in the list, switch **Open for pickup**. Pickups that were ordered before stay as they are |

## Discount codes

**Discount codes**, **Add a code**. The sentence at the top says in words what the code does. Read it before you save. A code never reduces the delivery. To stop a code, open it and switch **Switched on** off. It cannot be deleted.

**Only for chosen clients** makes a personal code. You give it to somebody on their page under **Clients** with **Give a code**. It appears in their account, and it works only for somebody who is signed in. **The shop does not tell them about it**, so write to them yourself.

## Clients

Everybody who has ordered, with what they ordered and spent. **Why is one person sometimes there twice?** The shop knows people by their email. Whoever signs in with Apple can hide it, and then Apple gives the shop another address. Two addresses are two clients.

## Team

**Settings**, **Team**, **Invite someone**. **Staff** see orders and stock. An **Owner** sees everything and can change everything, so choose only people you would give the keys of the shop.

When somebody leaves the team, press **Switch off** on the same day. They are signed out of all their devices at once.

## Figures and Excel

The **Dashboard** opens on the last 7 days. **Needs attention** is what to look at first: late orders, chocolates that run out, money to give back, emails that were not sent. Every number leads to the list behind it.

- **Sales is not the money you have.** It counts every order on the day it was **placed**, not delivered. Cash orders count at once, also before you have the cash. Cancelled orders and card orders that are not paid yet do not count.
- **So the past can change:** an order that is cancelled today disappears from the day on which it was placed.

**Export all** on Orders, Clients and Stock gives an Excel file. In the file of the orders, on the sheet **Orders**, add up the column **Sales**, not **Total**: cancelled orders count as 0 under **Sales**. It is the same sum as on the dashboard when **All** is chosen. The sheet **Chocolates** shows the prices before discounts and without delivery. These files hold names, phones and addresses. Give them to nobody except your accountant, and delete them when you are done.

## Taking photos

1. One box or one chocolate in each photo, nothing else. An open box shows **all 15 pieces**, people count them.
2. The camera about 30 degrees above the table, straight in front, and the same for all photos.
3. Soft light from above and a little from the left. No flash.
4. For the cover: PNG or WebP with a **transparent background**, at least 2000 pixels wide.
5. Photos with hands, a table or the packaging are welcome, but never as the first one.

**Before you pay a photographer, ask whether the new look of the shop is decided.** It may need other photos.

## When something is broken

| What you see | What to do |
|---|---|
| "No clear answer came" | Press the same button again. Nothing is saved or ordered twice |
| A page does not open | Check your internet with another website. Wait two minutes and try again |
| The shop does not open for anybody | Call the person who looks after the server: *[name and phone, before opening]*. Take orders by phone until then and write them down. When the shop is back, take these boxes off in **Stock** |
| An error page with "Reference" and a code | Take a picture of it and send it to the person who looks after the server. With the code they find the reason |
| Cards do not work, cash does | Call your payment provider. Orders in cash go on |
| Somebody else may know your password | **Settings**, **Team**, open your own name, **Send a new password link**. If you do not see **Team**: sign out, then **Forgot password?** at the sign-in. As soon as you have chosen the new one, every device is signed out, this one too |

**From the opening on** the shop makes a copy of everything each night and keeps 14 of them. *[Not switched on yet, before opening]*

---

<div dir="rtl">

# دليل إدارة المتجر

كيف تدير المتجر خطوة بخطوة وبكلمات بسيطة. الكلمات **بالخط العريض** هي نفسها المكتوبة على الشاشة.

*أماكن الصور مكتوب عندها [صورة]، وستُلتقط عندما يأخذ المتجر شكله الجديد. لم يراجع النص العربي بعدُ شخصٌ لغته الأم العربية (P6-07).*

**المحتويات:** [تسجيل الدخول](#تسجيل-الدخول) · [وصل طلب جديد](#وصل-طلب-جديد) · [تعديلات على الطلب](#تعديلات-على-الطلب) · [الشوكولاتة](#الشوكولاتة) · [المخزون](#المخزون) · [المواعيد والتوصيل والفروع](#المواعيد-والتوصيل-والفروع) · [رموز الخصم](#رموز-الخصم) · [العملاء](#العملاء) · [الفريق](#الفريق) · [الأرقام وملفات Excel](#الأرقام-وملفات-excel) · [التصوير](#التصوير) · [عند حدوث خلل](#عند-حدوث-خلل)

## تسجيل الدخول

افتح عنوان المتجر وأضف إليه `/admin`، ثم ادخل ببريدك الإلكتروني وكلمة المرور. بعد 30 يومًا ستسجّل الدخول من جديد. ومن **نسيت كلمة المرور؟** يصلك رابط صالح لمدة 24 ساعة.

**قبل افتتاح المتجر:** اكتب في **الإعدادات** ثم **المتجر** رقم **الهاتف** و**واتساب** و**البريد الإلكتروني للطلبات الجديدة** الحقيقية. البيانات الموجودة في البداية غير حقيقية: سيتصل العملاء برقم لا وجود له، ولن تصل رسائل الطلبات الجديدة إلى أحد.

**على كل جهاز تريد أن ينبّهك إلى الطلبات** افتح **الإعدادات** ثم **أنت وهذا الجهاز**:

- **إشعارات على هذا الجهاز** تنبّهك أينما كنت، حتى والهاتف في جيبك. على iPhone اضغط أولًا «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من هناك وسجّل الدخول مرة أخرى ثم فعّلها.
- **تنبيه صوتي للطلبات الجديدة** مناسب لشاشة موضوعة في المتجر، فهو يعمل فقط ما دامت صفحة **الطلبات** مفتوحة أمامك. ستسمعه مرة واحدة الآن لتعرفه. وبعد إعادة تحميل الصفحة المس الشاشة مرة في أي مكان، فالمتصفح يبقى صامتًا قبل ذلك.

[صورة: أنت وهذا الجهاز]

## وصل طلب جديد

افتح **الطلبات**. ما يجب تحضيره أولًا تجده في الأعلى. افتح الطلب، والزر الكبير أسفل الشاشة هو الخطوة التالية:

| اضغط | متى | العميل |
|---|---|---|
| **ابدأ التحضير** | عندما تبدأ. بعدها لا يستطيع العميل إلغاء الطلب بنفسه | لا يصله شيء |
| **إرسال مع السائق** | عندما ينطلق السائق | تصله رسالة |
| **تم التوصيل** | عندما يسلّم السائق الطلب، ويستلم المبلغ إن لم يُدفع بالبطاقة | تصله رسالة |

**عند الاستلام من الفرع** تكون الخطوتان الأخيرتان **جاهز للاستلام** ثم **تم الاستلام**. ويصل العميل إشعار عندما يجهز طلبه. وعندما يأتي أحد للاستلام اسأله عن **رقم الطلب** وعن **الاسم المكتوب على الطلب**، فالرقم وحده قد يسمعه غيره. والاسم هو اسم العميل، فقد يأتي شخص آخر ليستلم عنه. *[يقول المتجر للعملاء إن الرقم يكفي. لم يُحسم بعد، قبل الافتتاح]*

**الطلب الذي حالته «بانتظار الدفع» ليس له زر كبير.** ما زال العميل يدفع بالبطاقة، فلا تبدأ التحضير. إن لم يدفع خلال 30 دقيقة يُلغى الطلب تلقائيًا وتعود علبه إلى البيع. وإن نقلته بنفسك من **تغيير الحالة** أصبح طلبًا يُدفع نقدًا.

**المبلغ المطلوب نقدًا** هو ما يحصّله السائق أو الفرع. أما «مدفوع بالبطاقة. لا يوجد مبلغ للتحصيل.» فتعني ألا يُطلب من العميل شيء.

**قائمة التحضير** تجمع كل ما يُحضّر في يوم واحد: عدد العلب من كل نوع، وكل اسم يُكتب بالشوكولاتة. ومن **طباعة** داخل الطلب تطبع ورقة توضع مع العلبة. ولا تذكر الورقة أسعار الشوكولاتة أبدًا، فقد توضع مع هدية. ولا يظهر عليها مبلغ إلا إذا كان مطلوبًا نقدًا.

[صورة: طلب وخطوته التالية]

## تعديلات على الطلب

| ماذا حدث | ماذا تفعل |
|---|---|
| ضغطت الخطوة الخطأ | **تغيير الحالة** ثم اختر الحالة الصحيحة. عند الرجوع من «في الطريق» أو «تم التوصيل»، وللاستلام من الفرع من «جاهز للاستلام» أو «تم الاستلام»، يُطلب منك موعد. وقرّر إن كنت تريد **إبلاغ العميل**، فالرسالة التي أُرسلت لا يمكن استرجاعها |
| اتصل العميل ليغيّر الموعد أو العنوان أو رقم الهاتف | **تعديل البيانات**، ولتغيير الموعد فعّل **الموعد الجديد** |
| لم يجد السائق أحدًا | اتصل بالعميل، ثم **تعديل البيانات** ثم **الموعد الجديد**. يمكن ذلك والطلب في الطريق |
| يريد العميل علبًا أخرى، أو الاستلام من الفرع بدل التوصيل | لا يمكن تغيير ذلك داخل الطلب. ألغِ الطلب واطلب من العميل أن يطلب من جديد. والطلب الجديد يحتاج إلى المهلة نفسها مرة أخرى، فانظر معه أولًا إلى الموعد الذي سيحصل عليه |
| اتصل العميل ليلغي الطلب | **إلغاء الطلب**. يسألك مرة واحدة للتأكيد، وتعود العلب إلى المخزون تلقائيًا، **حتى العلبة المكتوب عليها اسم أو التي مع السائق**. ما لم يعد صالحًا للبيع اخصمه من **المخزون** |
| أعاد العميل طلبًا سُلّم إليه | أولًا **تغيير الحالة** إلى «في الطريق»، وللاستلام من الفرع إلى «جاهز للاستلام». اختر أي موعد و**أوقف إبلاغ العميل**، وإلا وصلته رسالة بأن طلبه في الطريق. ثم **إلغاء الطلب**، وأعد المبلغ، وصحّح العدد في **المخزون** |
| أُلغي طلب مدفوع بالبطاقة | أعد المبلغ **أولًا** من صفحة مزوّد الدفع، ثم اضغط **تسجيل إعادة المبلغ** داخل الطلب. المتجر يسجّل ذلك فقط ولا يحوّل المال بنفسه. وحتى ذلك الحين يبقى الطلب ضمن **يحتاج إلى انتباهك**. أما النقد فتعيده بيدك، ولا زر له |
| **يقول العميل إن الرسالة لم تصله** | لا يستطيع المتجر أن يعرف ذلك بنفسه: الرسالة إلى عنوان خاطئ تُقبل مثل غيرها، فلا تخبرك لوحة التحكم بشيء. اتصل بالعميل واقرأ له عنوان بريده. إن كان خاطئًا فصحّحه من **تعديل البيانات**، ثم اضغط **إرسال مرة أخرى**. رسالة «استلمنا طلبك» يمكن إرسالها من جديد حتى يُسلَّم الطلب أو يُلغى |
| **تقول لوحة التحكم إن رسالة لم تُرسل** | غالبًا لم تستجب خدمة البريد للحظات. افتح الطلب واضغط **إرسال مرة أخرى**. إن فشل الإرسال من جديد فراجع عنوان البريد مع العميل. وإن تكرّر ذلك مع كل طلب فاتصل بالمسؤول عن الخادم |
| اتصل عميل وتريد الوصول إلى طلبه | اكتب في البحث أي جزء: الرقم أو الاسم أو الهاتف أو المنطقة. تكفي بضعة أحرف أو أرقام، وإن لم يظهر شيء فاكتب أقل |

يمكن استعادة طلب ملغى من **تغيير الحالة** ما دامت الشوكولاتة متوفرة. **هل كان مدفوعًا بالبطاقة وأعدتَ المبلغ؟** اضغط أولًا **تسجيل إعادة المبلغ** ثم غيّر الحالة، فيصبح الطلب طلبًا يُدفع نقدًا. وإن نسيت ذلك يظن المتجر أنه مدفوع، فلا يحصّل أحد المبلغ.

## الشوكولاتة

**شوكولاتة جديدة، من الصورة إلى الصفحة الرئيسية.** الخطوات بترتيب الصفحة من الأعلى إلى الأسفل:

1. **الشوكولاتة** ثم **إضافة شوكولاتة**.
2. **إضافة صور.** الأولى هي الغلاف، ولكي تظهر في الصفحة الرئيسية يجب أن تكون **بلا خلفية** (انظر [التصوير](#التصوير)). اضغط كل صورة واكتب باللغتين ما يظهر فيها، فهذه الكلمات يسمعها من لا يرى.
3. اختر **الخلفية المتحركة** المناسبة للنكهة.
4. الاسم وجملة واحدة، بالعربية والإنجليزية.
5. السعر، والعدد **المتوفر**، و**التنبيه عند**. عندما يصل المخزون إلى هذا العدد تذكّرك لوحة التحكم، **ويقرأ العملاء أيضًا عدد العلب المتبقية**، فاجعله صغيرًا.
6. **ظاهرة في المتجر.** تخبرك الصفحة إن نقص اسم أو جملة أو السعر أو الصورة، ويمكنك الحفظ وهي مخفية. **لكنها لا تستطيع أن تخبرك بنقص أحد مسببات الحساسية**، انظر الخطوة 9.
7. **الموضع في الصفحة الرئيسية** من 1 إلى 4 إن أردت أن تتبدّل هناك. وإن كان الموضع لنوع آخر خرج ذلك النوع من الصفحة الرئيسية، وإن كان لشوكولاتتك موضع من قبل تبادل النوعان موضعيهما.
8. **يمكن كتابة اسم بالشوكولاتة.** فعّلها إن كنت تستطيع ذلك مع هذه العلبة، فهي متوقفة عند إضافة نوع جديد.
9. في **يحتوي على** حدّد كل ما يدخل في هذا النوع من مسببات الحساسية. من لديهم حساسية يعتمدون على ذلك، ولن ينبّهك شيء إن نسيت أحدها، فراجعه مع الوصفة في كل مرة. ثم **يُفضّل تناوله خلال (أسابيع)**.
10. **حفظ.**

**تغيير السعر:** افتح الشوكولاتة واكتب السعر ثم **حفظ**. الطلبات السابقة تبقى بسعرها القديم. وإذا كتبت **السعر السابق** يظهر مشطوبًا في المتجر.

**استبدال صورة واحدة:** افتح الشوكولاتة، اضغط الصورة، ثم **استبدال** ثم **حفظ**. وتبقى الصور الأخرى كما هي.

**إخفاء نوع من المتجر:** أوقف **ظاهرة في المتجر**، أو اضغط **إزالة هذه الشوكولاتة** في آخر الصفحة. تبقى في الطلبات القديمة. ولإعادتها: **عرض الشوكولاتة المُزالة** ثم **استعادة**. تعود مخفية وبلا موضع في الصفحة الرئيسية، فافتحها وشغّل **ظاهرة في المتجر**.

[صورة: شوكولاتة وصورها]

## المخزون

في **المخزون** كل الأعداد في صفحة واحدة. غيّرها ثم اضغط **حفظ** مرة واحدة. كل طلب يخصم علبه تلقائيًا، والطلب الملغى يعيدها. وعند الصفر يكتب المتجر أن الكمية نفدت.

**العدد هو ما لا يزال متاحًا للبيع، لا ما تراه على الرف.** علب كل الطلبات المفتوحة مخصومة منه، حتى التي موعدها بعد ثلاثة أسابيع. فلا تكتب ما تعدّه بيدك، وإلا بعت العلب نفسها مرتين. أضف فقط العلب التي لا ينتظرها أي طلب: تعرض الصفحة 5 وحضّرت 10، منها 4 لطلبات في **قائمة التحضير**، فاكتب 11.

**أخذت طلبًا بالهاتف؟** لا توجد له استمارة في لوحة التحكم. اكتبه عندك، واخصم علبه هنا.

إذا وصلت طلبات وأنت تكتب، يصحّح المتجر العدد بقدر ما بيع، وترى ذلك في السطر نفسه.

## المواعيد والتوصيل والفروع

كل هذا في **الإعدادات** ثم **المتجر**. واضغط **حفظ** في النهاية.

| تريد أن | افعل |
|---|---|
| تتوقف لفترة | **إيقاف الطلبات الجديدة مؤقتًا**. يستطيع الزوار التصفح دون الطلب، ولا تتأثر الطلبات الحالية. لا تنسَ إلغاء الإيقاف، ولوحة التحكم تذكّرك |
| تغلق يومًا | **أيام الإغلاق** ثم **إضافة يوم**. الطلبات المحددة لذلك اليوم تبقى، وترى عددها. لا يوجد خيار مثل «كل يوم جمعة»، فأضف كل تاريخ وحده |
| تغيّر ساعات العمل | **أوقات اليوم**: افتح السطر وغيّره، أو **إضافة وقت**. تسري على التوصيل وعلى الاستلام من الفرع، والطلبات الحالية تحتفظ بموعدها |
| تأخذ وقتًا أطول للتحضير | **المهلة بالساعات**. 24 تعني: لا موعد قبل مرور 24 ساعة على الطلب. **تجدها مرتين**، تحت **التوصيل** وتحت **الاستلام من الفرع**، فغيّرهما معًا |
| تحدّد عدد التوصيلات | **أوقات اليوم** ثم **عدد التوصيلات لكل وقت**. لا تُحسب طلبات الاستلام |
| تغيّر رسوم التوصيل | **الرسوم (درهم)**، و**مجاني ابتداءً من (علب)** |
| تفتح فرعًا للاستلام أو تغلقه | افتح الفرع في القائمة وغيّر **متاح للاستلام**. طلبات الاستلام السابقة تبقى كما هي |

## رموز الخصم

**رموز الخصم** ثم **إضافة رمز**. الجملة في أعلى الصفحة تشرح ما يفعله الرمز، فاقرأها قبل الحفظ. ولا يخفّض الرمز رسوم التوصيل أبدًا. ولإيقاف رمز افتحه وأوقف **مفعّل**. لا يمكن حذف الرموز.

**لعملاء محددين فقط** تجعل الرمز شخصيًا. تمنحه من صفحة العميل في **العملاء** عبر **منح رمز خصم**، فيظهر في حسابه، ولا يعمل إلا لمن سجّل الدخول. **المتجر لا يخبر العميل بذلك**، فاكتب له بنفسك.

## العملاء

كل من طلب من المتجر، مع طلباته وإجمالي إنفاقه. **لماذا يظهر الشخص نفسه مرتين أحيانًا؟** يعرف المتجر العملاء من بريدهم الإلكتروني. ومن يدخل بحساب Apple يستطيع إخفاء بريده، فتعطي Apple المتجر عنوانًا آخر. وكل عنوان عميل مستقل.

## الفريق

**الإعدادات** ثم **الفريق** ثم **دعوة شخص**. يرى **فريق العمل** الطلبات والمخزون فقط. أما **الإدارة** فترى كل شيء وتغيّر كل شيء، فلا تخترها إلا لمن تأتمنه على مفاتيح المتجر.

عندما يترك أحد العمل اضغط **إيقاف الحساب** في اليوم نفسه، فيخرج من كل أجهزته فورًا.

## الأرقام وملفات Excel

تفتح **لوحة التحكم** على آخر 7 أيام. ابدأ بقسم **يحتاج إلى انتباهك**: طلبات متأخرة، وشوكولاتة توشك أن تنفد، ومبالغ يجب إعادتها، ورسائل لم تُرسل. وكل رقم يقودك إلى القائمة التي وراءه.

- **المبيعات ليست المال الذي وصلك.** كل طلب يُحسب في يوم **الطلب** لا في يوم التسليم. الطلبات النقدية تُحسب فورًا، حتى قبل أن تستلم المبلغ. أما الطلبات الملغاة وطلبات البطاقة التي لم تُدفع بعد فلا تُحسب.
- **لذلك قد تتغيّر أرقام الأيام الماضية:** الطلب الذي يُلغى اليوم يختفي من اليوم الذي طُلب فيه.

**تصدير الكل** في الطلبات والعملاء والمخزون يعطيك ملف Excel. في ملف الطلبات اجمع عمود **المبيعات** في ورقة **الطلبات**، لا عمود **الإجمالي**، فالملغى يُحسب صفرًا في عمود **المبيعات**. ومجموعه يساوي رقم لوحة التحكم عند اختيار **الكل**. أما ورقة **الشوكولاتة** فتعرض الأسعار قبل الخصم ومن دون التوصيل. في هذه الملفات أسماء وأرقام هواتف وعناوين، فلا تعطها لأحد غير محاسبك، واحذفها بعد أن تنتهي منها.

## التصوير

1. علبة واحدة أو قطعة واحدة في كل صورة، ولا شيء غيرها. والعلبة المفتوحة تظهر فيها **القطع الخمس عشرة كلها**، فالناس يعدّونها.
2. الكاميرا أعلى من الطاولة بنحو 30 درجة، ومن الأمام مباشرة، وبالوضع نفسه في كل الصور.
3. ضوء ناعم من الأعلى ومن اليسار قليلًا، ودون فلاش.
4. للغلاف: PNG أو WebP **بخلفية شفافة**، وبعرض 2000 بكسل على الأقل.
5. الصور التي فيها يد أو طاولة أو التغليف مرحّب بها، لكن ليس كصورة أولى.

**قبل أن تدفع لمصوّر، اسأل هل اعتُمد الشكل الجديد للمتجر.** فقد يحتاج إلى صور أخرى.

## عند حدوث خلل

| ما تراه | ماذا تفعل |
|---|---|
| «لم يصل رد واضح» | اضغط الزر نفسه مرة أخرى. لن يُحفظ شيء مرتين، ولن يُسجَّل طلب مرتين |
| صفحة لا تفتح | جرّب موقعًا آخر لتتأكد من الإنترنت، وانتظر دقيقتين ثم حاول من جديد |
| المتجر لا يفتح عند أحد | اتصل بالمسؤول عن الخادم: *[الاسم والهاتف، قبل الافتتاح]*. وحتى يعود، خذ الطلبات بالهاتف واكتبها. وعندما يعود اخصم هذه العلب من **المخزون** |
| صفحة خطأ عليها «الرقم المرجعي» | صوّرها وأرسل الصورة إلى المسؤول عن الخادم. بهذا الرقم يعرف السبب |
| الدفع بالبطاقة لا يعمل، والدفع نقدًا يعمل | اتصل بمزوّد الدفع. الطلبات النقدية مستمرة |
| قد يعرف غيرك كلمة مرورك | **الإعدادات** ثم **الفريق**، افتح اسمك واضغط **إرسال رابط جديد لكلمة المرور**. وإن لم تجد **الفريق** فسجّل الخروج ثم اضغط **نسيت كلمة المرور؟** في صفحة الدخول. وعندما تختار الكلمة الجديدة يُسجَّل خروج كل الأجهزة، وهذا الجهاز أيضًا |

**ابتداءً من الافتتاح** يحفظ المتجر كل ليلة نسخة من كل شيء، ويحتفظ بآخر 14 نسخة. *[لم يُفعَّل بعد، قبل الافتتاح]*

</div>
