# WhatsApp message templates – HANI Loans Books

Submit these in **Meta Business Suite → WhatsApp Manager → Message templates → Create template**.
Template names must match exactly (the server functions use them). Create each one twice: language **Telugu** and **English**.

---

## 1. `hani_order_ready`  — Category: **Utility**

Sent once, right after a payment succeeds, and only if the buyer ticked "My book is ready / order updates".

Variables: `{{1}}` = book title, `{{2}}` = library link (https://store.haniloans.in/library.html)

**Telugu (te)**
```
నమస్తే! మీరు కొన్న "{{1}}" బుక్ మీ HANI లైబ్రరీలో సిద్ధంగా ఉంది.
ఇక్కడ డౌన్‌లోడ్ చేసుకోండి లేదా వినండి: {{2}}
– HANI Consultancy Services, బొబ్బిలి
```

**English (en)**
```
Hello! Your book "{{1}}" is ready in your HANI library.
Download or listen here: {{2}}
– HANI Consultancy Services, Bobbili
```

Sample values for Meta's review: `{{1}}` = CIBIL Score Complete Guide, `{{2}}` = https://store.haniloans.in/library.html

---

## 2. `hani_new_book`  — Category: **Marketing**

Sent only when the owner presses "Send to all who agreed" on the admin page, and only to readers who ticked "New book releases" and never replied STOP. Never sent twice for the same book.

Variables: `{{1}}` = book title, `{{2}}` = book page link

**Telugu (te)**
```
కొత్త తెలుగు బుక్ విడుదలైంది: "{{1}}"
వివరాలు, ధర ఇక్కడ చూడండి: {{2}}
ఈ మెసేజ్‌లు వద్దనుకుంటే STOP అని రిప్లై చేయండి.
– HANI Consultancy Services
```

**English (en)**
```
New Telugu book released: "{{1}}"
See details and price: {{2}}
Reply STOP to stop these messages.
– HANI Consultancy Services
```

Sample values: `{{1}}` = Home Loan Complete Guide, `{{2}}` = https://store.haniloans.in/home-loan-complete-guide.html

---

## Rules we follow (keep it this way)
- Only people who ticked a box on their library page get messages. The exact consent text and time are saved.
- Replying STOP / ఆపు / వద్దు switches off **all** messages for that number at once (wa-webhook).
- No loan offers, no "guaranteed approval", no messages to numbers that did not opt in, no bought lists.
- The WhatsApp Cloud API number must be a **new number** that is not used in the WhatsApp app. Keep +91 83280 24726 on your phone for normal chats (the floating "Chat with us" button opens that number).

## Secrets to add in Supabase → Edge Functions → Secrets
| Name | Where to find it |
|---|---|
| `WA_TOKEN` | Meta app → WhatsApp → API Setup → permanent token (System User token) |
| `WA_PHONE_ID` | Meta app → WhatsApp → API Setup → "Phone number ID" (a long number, not the phone number) |
| `WA_APP_SECRET` | Meta app → Settings → Basic → App secret |
| `WA_VERIFY_TOKEN` | Any long word you make up; type the same word in Meta when adding the webhook |

Webhook address for Meta: `https://<your-project>.supabase.co/functions/v1/wa-webhook` — subscribe to the **messages** field.
Enter these secrets yourself in Supabase. Never paste them in chat.
