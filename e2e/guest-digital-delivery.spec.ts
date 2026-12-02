import {test,expect} from "@playwright/test";
import {guestReceipt} from "../cloudflare/workers/api/src/guestReceipt";
for(const width of [390,1280])test("guest checkout and private delivery at "+width+"px",async({page},testInfo)=>{
 await page.setViewportSize({width,height:850});await page.route("https://api.avyron.ro/**",r=>r.fulfill({status:404,json:{}}));
 await page.route("**/api/public/digital/offers/carte-de-vizita",r=>r.fulfill({json:{offer:{name:"Carte de vizită digitală",amount:2100,terms:"",revision:"a".repeat(64),formats:["vcf","svg"],assisted:false,whatsapp:true}}}));
 await page.goto("/carte-de-vizita");const card=page.locator("form").filter({has:page.getByRole("button",{name:/Plătește cu cardul/})});
 await expect(card).toBeVisible();const cookies=page.getByRole("button",{name:"Doar necesare",exact:true});if(await cookies.isVisible())await cookies.click();const designer=page.locator("#card-designer");await designer.getByLabel("Nume",{exact:true}).fill("Firma Exemplu");await designer.getByLabel("Companie").fill("Atelier");await designer.getByLabel("E-mail profesional").fill("hello@example.test");await designer.getByLabel("Telefon").fill("+40700000000");expect(await card.getByLabel(/Doresc să primesc/).isChecked()).toBe(false);await card.getByLabel(/Am verificat comanda/).check();
 await card.screenshot({path:testInfo.outputPath("checkout.png"),style:"header,nav,[role=dialog],.fixed {display:none!important}"});
 await page.route("**/api/public/digital/checkout",r=>{expect(r.request().postDataJSON()).toMatchObject({amount:2100,fields:{name:"Firma Exemplu"},terms:true});expect(r.request().postDataJSON().whatsapp).toBeUndefined();return r.fulfill({json:{url:"https://checkout.stripe.com/c/pay/fixture"}})});
 await page.route("https://checkout.stripe.com/**",r=>r.fulfill({body:"Synthetic checkout"}));
 await card.getByRole("button",{name:/Plătește cu cardul/}).click();await page.getByRole("button",{name:"Continuă plata Studio în Stripe"}).click();await expect(page).toHaveURL("https://checkout.stripe.com/c/pay/fixture");
 await page.route("**/digital/receipt",r=>r.fulfill({contentType:"text/html",body:guestReceipt(false,"fixture")}));
 await page.route("**/digital/delivery",r=>r.request().postDataJSON().format?r.fulfill({headers:{"Content-Disposition":'attachment; filename="card.vcf"',"Content-Type":"text/vcard"},body:"BEGIN:VCARD\r\nEND:VCARD"}):r.fulfill({json:{state:"ready",name:"Carte de vizită digitală",formats:["vcf","svg"]}}));
 await page.goto("/digital/receipt#fixture");await expect(page.getByRole("heading",{name:"Carte de vizită digitală"})).toBeVisible();await expect(page.getByRole("button",{name:"Trimite linkul prin WhatsApp"})).toBeVisible();const download=page.waitForEvent("download");await page.getByRole("button",{name:"Descarcă VCF"}).click();expect((await download).suggestedFilename()).toBe("card.vcf");
 await page.screenshot({path:testInfo.outputPath("delivery.png")});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("an assisted Studio order carries the reviewed configuration into guest checkout", async ({ page }) => {
  const item = "service-studio-assisted-ambalaje-personalizate";
  await page.route("https://api.avyron.ro/**", route => route.fulfill({ status: 404, json: {} }));
  await page.route("**/api/public/digital/offers/" + item, route => route.fulfill({
    json: { offer: {
      name: "Pregătire asistată",
      amount: 4300,
      formats: ["zip"],
      assisted: true,
      whatsapp: false,
      terms: "",
      revision: "a".repeat(64),
    } },
  }));
  await page.goto("/ambalaje-personalizate");
  await page.getByRole("button", { name: "Doar necesare", exact: true }).click();
  await page.getByRole("link", { name: "Alege ambalajul produsului" }).click();

  const quote = page.locator("#studio-quote");
  await quote.getByLabel("Ce pregătim?").selectOption({ label: "Etichetă" });
  await quote.getByLabel("Produsul și recipientul").fill("Borcan pentru miere");
  await quote.getByLabel("Dimensiuni în mm").fill("70 × 45");
  await quote.getByRole("combobox", { name: "Material", exact: true }).selectOption({ label: "Hârtie" });
  await quote.getByLabel(/Tiraj estimat/).fill("250");
  await quote.getByRole("button", { name: "Vezi ce trimiți" }).click();
  await expect(quote.getByRole("complementary")).toContainText("Borcan pentru miere");

  const purchase = quote.locator("#purchase-" + item);
  await expect(purchase.getByRole("heading", { name: "Comandă personalizarea" })).toBeVisible();
  await purchase.getByLabel(/Am verificat comanda/).check();
  await page.route("**/api/public/digital/checkout", route => {
    const order = route.request().postDataJSON();
    expect(order.item).toBe(item);
    expect(order.amount).toBe(4300);
    expect(order.fields.brief).toContain("Borcan pentru miere");
    expect(order.fields.brief).toContain("Hârtie");
    return route.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/assisted-fixture" } });
  });
  await page.route("https://checkout.stripe.com/**", route => route.fulfill({ body: "Synthetic checkout" }));
  await purchase.getByRole("button", { name: /Plătește cu cardul/ }).click();
  await page.getByRole("button",{name:"Continuă plata Studio în Stripe"}).click();await expect(page).toHaveURL("https://checkout.stripe.com/c/pay/assisted-fixture");
});
