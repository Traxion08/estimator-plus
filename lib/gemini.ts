import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { Accessory, Vehicle, CustomerEnquiry } from "../data/store";

const GEMINI_API_KEY_STORAGE = "accessory_estimator_gemini_api_key_v1";
const DEFAULT_MODEL = "gemini-3.8-flash";

// Retrieve saved API key (or environment variable fallback)
export async function getGeminiApiKey(): Promise<string> {
  try {
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(GEMINI_API_KEY_STORAGE);
      if (stored && stored.trim().length > 0) return stored.trim();
    } else {
      const stored = await AsyncStorage.getItem(GEMINI_API_KEY_STORAGE);
      if (stored && stored.trim().length > 0) return stored.trim();
    }
  } catch {}

  const envKey =
    process.env.EXPO_PUBLIC_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    "";
  return envKey.trim();
}

// Persist user-configured Gemini API Key
export async function saveGeminiApiKey(key: string): Promise<void> {
  const cleaned = key.trim();
  try {
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      if (cleaned) {
        localStorage.setItem(GEMINI_API_KEY_STORAGE, cleaned);
      } else {
        localStorage.removeItem(GEMINI_API_KEY_STORAGE);
      }
    } else {
      if (cleaned) {
        await AsyncStorage.setItem(GEMINI_API_KEY_STORAGE, cleaned);
      } else {
        await AsyncStorage.removeItem(GEMINI_API_KEY_STORAGE);
      }
    }
  } catch {}
}

// Test key connectivity to Gemini 3.8 Flash
export async function testGeminiConnection(keyToTest?: string): Promise<{ success: boolean; message: string }> {
  const apiKey = (keyToTest || (await getGeminiApiKey())).trim();
  if (!apiKey) {
    return { success: false, message: "No API Key provided. Please paste your Google Gemini API key." };
  }

  try {
    // Attempt 1: Modern Gemini Interactions API
    const response = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        input: "Respond with only 'OK' if you receive this connection check test."
      })
    });

    if (response.ok) {
      return { success: true, message: "Connected successfully to Google Gemini 3.8 Flash via Interactions API!" };
    }

    // Attempt 2: Fallback to generateContent
    const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${apiKey}`;
    const fallbackRes = await fetch(fallbackUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "Ping test. Respond with OK." }] }]
      })
    });

    if (fallbackRes.ok) {
      return { success: true, message: "Connected successfully to Google Gemini 3.8 Flash!" };
    }

    const errData = await fallbackRes.json().catch(() => ({}));
    return {
      success: false,
      message: errData?.error?.message || `API error (${fallbackRes.status}): verify your API key and permissions.`
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Network request failed while connecting to Gemini API."
    };
  }
}

// Internal caller that handles modern Interactions API + fallback to generateContent
async function callGeminiStructured<T>(
  prompt: string,
  schema: any,
  systemInstruction?: string
): Promise<{ data: T; isLive: boolean } | null> {
  const apiKey = await getGeminiApiKey();

  if (apiKey) {
    // 1. Try Interactions API
    try {
      const fullPrompt = systemInstruction
        ? `${systemInstruction}\n\nUser Request:\n${prompt}`
        : prompt;

      const interactionsPayload = {
        model: DEFAULT_MODEL,
        input: fullPrompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: schema
        }
      };

      const res = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(interactionsPayload)
      });

      if (res.ok) {
        const jsonRes = await res.json();
        // Extract text from model_output step
        let outputText = "";
        if (jsonRes.steps && Array.isArray(jsonRes.steps)) {
          for (const step of jsonRes.steps) {
            if (step.type === "model_output" && Array.isArray(step.content)) {
              for (const c of step.content) {
                if (c.type === "text" && c.text) {
                  outputText += c.text;
                }
              }
            }
          }
        }
        if (!outputText && jsonRes.output_text) {
          outputText = jsonRes.output_text;
        }

        if (outputText) {
          const parsed = JSON.parse(outputText) as T;
          return { data: parsed, isLive: true };
        }
      }
    } catch (e) {
      // Continue to generateContent fallback
    }

    // 2. Try generateContent fallback
    try {
      const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${apiKey}`;
      const genBody: any = {
        contents: [
          {
            parts: [
              {
                text: `${systemInstruction ? systemInstruction + "\n\n" : ""}${prompt}\n\nIMPORTANT: Respond with valid JSON strictly adhering to the requested JSON schema.`
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      };

      const fallbackRes = await fetch(fallbackUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(genBody)
      });

      if (fallbackRes.ok) {
        const json = await fallbackRes.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText) as T;
          return { data: parsed, isLive: true };
        }
      }
    } catch (e) {
      // Fall through to smart offline fallback
    }
  }

  return null;
}

// -------------------------------------------------------------
// FEATURE 1: AI SMART ACCESSORY PACKAGE & CONSULTANT ADVISOR
// -------------------------------------------------------------

export type GeminiBundleResult = {
  packageName: string;
  summary: string;
  targetPersona: string;
  items: {
    accessoryId: number | string;
    name: string;
    category: string;
    price: number;
    install: number;
    quantity: number;
    reason: string;
  }[];
  salesPitch: string;
  dealershipTip: string;
  totalParts: number;
  totalInstall: number;
  estimatedGst: number;
  grandTotal: number;
  isAiGenerated: boolean;
};

export async function generateGeminiAccessoryBundle(
  vehicle: Vehicle,
  catalog: Accessory[],
  options: {
    persona?: string;
    budget?: number;
    customQuery?: string;
  }
): Promise<GeminiBundleResult> {
  const { persona = "All-Weather & Family Protection", budget, customQuery } = options;

  // Filter catalog to accessories compatible with this vehicle
  const compatible = catalog.filter(
    a => !a.vehicleIds || a.vehicleIds.length === 0 || a.vehicleIds.map(String).includes(String(vehicle.id))
  );

  const simplifiedCatalog = compatible.map(a => ({
    id: a.id,
    name: a.name,
    category: a.category,
    price: a.price,
    install: a.install,
    description: a.description || ""
  }));

  const systemInstruction = `You are the Master Accessory Consultant at Autobahn Mahindra Dealership. 
You recommend high-value, authentic accessory packages for customers purchasing new Mahindra vehicles.
You must choose accessories ONLY from the provided catalog. Use exact accessory id numbers.
Provide compelling dealership selling points, customer lifestyle benefits, and pricing justification.`;

  const prompt = `Vehicle Information:
Model: ${vehicle.model}
Variant: ${vehicle.variant}
Year: ${vehicle.year}
Fuel / Transmission: ${vehicle.fuel || "Diesel"} / ${vehicle.transmission || "Automatic"}
Category: ${vehicle.category || "SUV"}

Customer Requirement / Target Persona:
${persona}
${customQuery ? `Specific Customer Notes/Preferences: "${customQuery}"` : ""}
${budget ? `Maximum Budget Cap: ₹${budget.toLocaleString("en-IN")}` : "Budget: Flexible / Value Maximizing"}

Available Compatible Accessories:
${JSON.stringify(simplifiedCatalog, null, 2)}

Create an optimal recommended accessory package tailored specifically to this Mahindra vehicle and customer requirement.
Select 3 to 6 essential and complementary items. Specify a quantity of 1 for each (or 2 where appropriate).
Explain why each accessory was chosen for this specific vehicle and persona.`;

  const schema = {
    type: "object",
    properties: {
      packageName: { type: "string", description: "Catchy package name (e.g., 'Thar Roxx Mountain Expedition Pack')" },
      summary: { type: "string", description: "Overview of why this package matches customer lifestyle" },
      targetPersona: { type: "string", description: "Customer persona title" },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            accessoryId: { type: "integer", description: "ID matching an item in the provided catalog" },
            quantity: { type: "integer", description: "Quantity recommended, usually 1" },
            reason: { type: "string", description: "Specific customer benefit and reason for this vehicle" }
          },
          required: ["accessoryId", "quantity", "reason"]
        }
      },
      salesPitch: { type: "string", description: "2-sentence dealership closing pitch for sales executive" },
      dealershipTip: { type: "string", description: "Tactical margin or fitment negotiation advice" }
    },
    required: ["packageName", "summary", "targetPersona", "items", "salesPitch", "dealershipTip"]
  };

  const aiResult = await callGeminiStructured<{
    packageName: string;
    summary: string;
    targetPersona: string;
    items: { accessoryId: number; quantity: number; reason: string }[];
    salesPitch: string;
    dealershipTip: string;
  }>(prompt, schema, systemInstruction);

  if (aiResult?.data) {
    const raw = aiResult.data;
    const enrichedItems = raw.items
      .map(item => {
        const found = compatible.find(a => Number(a.id) === Number(item.accessoryId));
        if (!found) return null;
        return {
          accessoryId: found.id,
          name: found.name,
          category: found.category,
          price: found.price,
          install: found.install,
          quantity: item.quantity || 1,
          reason: item.reason
        };
      })
      .filter(Boolean) as GeminiBundleResult["items"];

    if (enrichedItems.length > 0) {
      const totalParts = enrichedItems.reduce((s, i) => s + i.price * i.quantity, 0);
      const totalInstall = enrichedItems.reduce((s, i) => s + i.install * i.quantity, 0);
      const gst = Math.round(((totalParts + totalInstall) * 18) / 100);
      const grand = totalParts + totalInstall + gst;

      return {
        packageName: raw.packageName || `${vehicle.model} Signature Pack`,
        summary: raw.summary || "Curated genuine Mahindra accessories tailored for your lifestyle.",
        targetPersona: raw.targetPersona || persona,
        items: enrichedItems,
        salesPitch: raw.salesPitch || "Genuine OEM fitment with full 3-year warranty guarantee.",
        dealershipTip: raw.dealershipTip || "Offer complimentary fitment on electronics to secure the booking.",
        totalParts,
        totalInstall,
        estimatedGst: gst,
        grandTotal: grand,
        isAiGenerated: aiResult.isLive
      };
    }
  }

  // Smart Offline Fallback tailored by vehicle & persona
  return generateOfflineBundle(vehicle, compatible, persona, budget, customQuery);
}

// -------------------------------------------------------------
// FEATURE 2: AI CROSS-SELL & COMPLEMENTARY ACCESSORIES
// -------------------------------------------------------------

export type CrossSellSuggestion = {
  accessoryId: number | string;
  name: string;
  category: string;
  price: number;
  install: number;
  reason: string;
  urgency: "high" | "recommended";
};

export async function generateCrossSellRecommendations(
  vehicle: Vehicle,
  selectedIds: (number | string)[],
  allAccessories: Accessory[]
): Promise<{ suggestions: CrossSellSuggestion[]; insight: string; isAiGenerated: boolean }> {
  const compatible = allAccessories.filter(
    a => !a.vehicleIds || a.vehicleIds.length === 0 || a.vehicleIds.map(String).includes(String(vehicle.id))
  );

  const selectedList = compatible.filter(a => selectedIds.map(String).includes(String(a.id)));
  const unselectedList = compatible.filter(a => !selectedIds.map(String).includes(String(a.id)));

  if (unselectedList.length === 0) {
    return {
      suggestions: [],
      insight: "All compatible accessories have already been added to this quotation!",
      isAiGenerated: false
    };
  }

  const prompt = `Vehicle: ${vehicle.model} (${vehicle.variant})
Currently Selected Accessories:
${selectedList.map(a => `- ${a.name} (${a.category}, ₹${a.price})`).join("\n") || "None selected yet"}

Available Unselected Accessories:
${unselectedList.map(a => `- ID ${a.id}: ${a.name} (${a.category}, ₹${a.price}, install ₹${a.install})`).join("\n")}

Identify the top 2 or 3 missing accessories that best complement the currently selected items or complete essential vehicle protection/convenience.
Explain why each item should be added before vehicle delivery.`;

  const schema = {
    type: "object",
    properties: {
      insight: { type: "string", description: "Brief sales insight about the current combination" },
      suggestions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            accessoryId: { type: "integer", description: "Catalog accessory ID" },
            reason: { type: "string", description: "Why this complements the existing selections" },
            urgency: { type: "string", enum: ["high", "recommended"] }
          },
          required: ["accessoryId", "reason", "urgency"]
        }
      }
    },
    required: ["insight", "suggestions"]
  };

  const aiResult = await callGeminiStructured<{
    insight: string;
    suggestions: { accessoryId: number; reason: string; urgency: "high" | "recommended" }[];
  }>(prompt, schema, "You are an automotive retail cross-sell specialist at Mahindra.");

  if (aiResult?.data) {
    const raw = aiResult.data;
    const suggestions: CrossSellSuggestion[] = raw.suggestions
      .map(s => {
        const found = unselectedList.find(a => Number(a.id) === Number(s.accessoryId));
        if (!found) return null;
        return {
          accessoryId: found.id,
          name: found.name,
          category: found.category,
          price: found.price,
          install: found.install,
          reason: s.reason,
          urgency: s.urgency || "recommended"
        };
      })
      .filter(Boolean) as CrossSellSuggestion[];

    if (suggestions.length > 0) {
      return {
        suggestions,
        insight: raw.insight || "Recommended complementary items to complete your vehicle setup.",
        isAiGenerated: aiResult.isLive
      };
    }
  }

  // Offline heuristic fallback
  const suggestions: CrossSellSuggestion[] = [];
  const selectedCategories = new Set(selectedList.map(s => s.category));

  if (!selectedCategories.has("Protection")) {
    const prot = unselectedList.find(a => a.category === "Protection" || a.name.includes("Mat"));
    if (prot) {
      suggestions.push({
        accessoryId: prot.id,
        name: prot.name,
        category: prot.category,
        price: prot.price,
        install: prot.install,
        reason: "Protects vehicle floor and bodywork from daily wear and tear.",
        urgency: "high"
      });
    }
  }

  if (!selectedCategories.has("Electronics")) {
    const elec = unselectedList.find(a => a.category === "Electronics");
    if (elec) {
      suggestions.push({
        accessoryId: elec.id,
        name: elec.name,
        category: elec.category,
        price: elec.price,
        install: elec.install,
        reason: "Essential for modern drive safety and convenient mobile integration.",
        urgency: "recommended"
      });
    }
  }

  if (suggestions.length === 0 && unselectedList.length > 0) {
    const item = unselectedList[0];
    suggestions.push({
      accessoryId: item.id,
      name: item.name,
      category: item.category,
      price: item.price,
      install: item.install,
      reason: "Popular dealer choice with genuine warranty fitment.",
      urgency: "recommended"
    });
  }

  return {
    suggestions,
    insight: "Customers purchasing this model frequently add floor protection and electronic safety accessories.",
    isAiGenerated: false
  };
}

// -------------------------------------------------------------
// FEATURE 3: AI CRM DEAL CLOSER & WHATSAPP PITCH GENERATOR
// -------------------------------------------------------------

export type CrmDealStrategy = {
  dealTemperature: "Hot" | "Warm" | "Cooling";
  dealScore: number;
  temperatureReason: string;
  objectionHandling: { objection: string; response: string }[];
  whatsappMessages: {
    id: string;
    title: string;
    badge: string;
    text: string;
  }[];
  recommendedAction: string;
  isAiGenerated: boolean;
};

export async function generateCrmDealStrategy(
  enquiry: CustomerEnquiry,
  vehicle?: Vehicle,
  accessories: Accessory[] = []
): Promise<CrmDealStrategy> {
  const quotedAccessories = accessories.filter(a =>
    enquiry.accessoryIds.map(String).includes(String(a.id))
  );

  const prompt = `Customer Enquiry Profile:
Customer Name: ${enquiry.customerName}
Phone: ${enquiry.phone}
Quoted Vehicle: ${vehicle ? `${vehicle.model} ${vehicle.variant} (${vehicle.year})` : "Mahindra Vehicle"}
Quoted Accessories (${quotedAccessories.length} items):
${quotedAccessories.map(a => `- ${a.name} (₹${a.price})`).join("\n") || "None specified"}
Quotation Value: ₹${(enquiry.total || 0).toLocaleString("en-IN")}
Status: ${enquiry.status}
Initial Enquiry Notes: "${enquiry.notes || "None"}"
Latest Follow-up Notes: "${enquiry.followUpNotes || "None"}"
Follow-up Scheduled At: ${enquiry.followUpAt || "Not set"}

Analyze this CRM lead and generate an intelligent dealership sales follow-up strategy:
1. Deal temperature (Hot, Warm, or Cooling) with a 0-100 probability score.
2. Anticipate 2 common customer objections (price, fitment wait time, or necessity) and give persuasive dealer talking points.
3. Generate 3 tailored, professional WhatsApp messages in an authentic Indian automotive dealership tone:
   - Message 1: High urgency / Special fitment benefit (e.g. priority bay allocation or limited festive labour discount).
   - Message 2: Value & safety focus (emphasizing genuine Mahindra OEM warranty, resale value, and precision fitment).
   - Message 3: Friendly consultative check-in (inquiring about vehicle delivery date and fitment schedule).`;

  const schema = {
    type: "object",
    properties: {
      dealTemperature: { type: "string", enum: ["Hot", "Warm", "Cooling"] },
      dealScore: { type: "integer", description: "Score between 10 and 99" },
      temperatureReason: { type: "string", description: "Why the lead is scored this way" },
      objectionHandling: {
        type: "array",
        items: {
          type: "object",
          properties: {
            objection: { type: "string", description: "Potential customer hesitation" },
            response: { type: "string", description: "Persuasive sales executive response" }
          },
          required: ["objection", "response"]
        }
      },
      whatsappMessages: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            badge: { type: "string" },
            text: { type: "string" }
          },
          required: ["id", "title", "badge", "text"]
        }
      },
      recommendedAction: { type: "string", description: "Next step for the sales representative" }
    },
    required: [
      "dealTemperature",
      "dealScore",
      "temperatureReason",
      "objectionHandling",
      "whatsappMessages",
      "recommendedAction"
    ]
  };

  const aiResult = await callGeminiStructured<CrmDealStrategy>(
    prompt,
    schema,
    "You are the Senior CRM & Sales Director at an authorized Mahindra dealership."
  );

  if (aiResult?.data) {
    return {
      ...aiResult.data,
      isAiGenerated: aiResult.isLive
    };
  }

  // Heuristic offline fallback
  const vehicleName = vehicle?.model || "your Mahindra";
  const firstName = enquiry.customerName.split(" ")[0];
  const totalFormatted = `₹${(enquiry.total || 0).toLocaleString("en-IN")}`;

  return {
    dealTemperature: enquiry.status === "new" ? "Hot" : enquiry.status === "follow_up" ? "Warm" : "Warm",
    dealScore: enquiry.status === "new" ? 85 : 72,
    temperatureReason: "Active enquiry with customized vehicle accessory quote generated.",
    objectionHandling: [
      {
        objection: "Customer says accessories are cheaper in the aftermarket.",
        response:
          "Highlight that genuine Mahindra accessories preserve the manufacturer electrical and structural warranty, ensure calibrated airbag compatibility, and come with a 3-year OEM guarantee."
      },
      {
        objection: "Customer wants to postpone accessory fitment until the first service.",
        response:
          "Explain that pre-delivery installation avoids multiple dealership visits, ensures spotless factory finish, and can often be rolled into the vehicle finance package."
      }
    ],
    whatsappMessages: [
      {
        id: "urgency",
        title: "Exclusive Delivery Fitment Slot",
        badge: "High Urgency",
        text: `Namaste ${firstName} ji, Vikram from Autobahn Mahindra here. We are finalizing vehicle delivery batches for this week. If you confirm your ${vehicleName} accessories package (${totalFormatted}) today, I can arrange priority installation and waive fitment labour charges. When can we lock this in?`
      },
      {
        id: "value",
        title: "Genuine OEM Warranty & Value",
        badge: "Value & Safety",
        text: `Dear ${firstName}, greetings from Autobahn Mahindra! Your tailored accessory quote for the ${vehicleName} is ready (${totalFormatted}). All items are 100% genuine Mahindra accessories backed by our 3-year warranty and insurance-approved fitment. Would you like me to reserve stock for your chassis?`
      },
      {
        id: "consultative",
        title: "Friendly Follow-up & Customization",
        badge: "Consultative",
        text: `Hello ${firstName} ji, hope you are doing well! Just following up on your ${vehicleName} quotation. Have you had a chance to review the accessories list? If you would like to adjust any items or explore alternative packages, I am available to assist you anytime today.`
      }
    ],
    recommendedAction: "Call customer within 24 hours to address colour or variant options, then send the Value & Safety WhatsApp message.",
    isAiGenerated: false
  };
}

// -------------------------------------------------------------
// HELPER: OFFLINE BUNDLE GENERATOR
// -------------------------------------------------------------

function generateOfflineBundle(
  vehicle: Vehicle,
  compatible: Accessory[],
  persona: string,
  budget?: number,
  customQuery?: string
): GeminiBundleResult {
  let selected = [...compatible];

  const lowerPersona = (persona + " " + (customQuery || "")).toLowerCase();

  if (lowerPersona.includes("monsoon") || lowerPersona.includes("rain") || lowerPersona.includes("weather")) {
    selected = compatible.filter(
      a =>
        a.name.includes("Mat") ||
        a.name.includes("Cover") ||
        a.name.includes("Ceramic") ||
        a.name.includes("Mud") ||
        a.category === "Protection" ||
        a.category === "Car Care"
    );
  } else if (lowerPersona.includes("off-road") || lowerPersona.includes("adventure") || lowerPersona.includes("rugged")) {
    selected = compatible.filter(
      a =>
        a.name.includes("Step") ||
        a.name.includes("Rust") ||
        a.name.includes("Guard") ||
        a.name.includes("Mud") ||
        a.name.includes("Dash") ||
        a.category === "Protection" ||
        a.category === "Exterior"
    );
  } else if (lowerPersona.includes("tech") || lowerPersona.includes("luxury") || lowerPersona.includes("executive")) {
    selected = compatible.filter(
      a =>
        a.category === "Electronics" ||
        a.name.includes("Leather") ||
        a.name.includes("LED") ||
        a.category === "Styling"
    );
  }

  // Ensure 3-5 items
  if (selected.length < 3) {
    const extra = compatible.filter(a => !selected.includes(a));
    selected = [...selected, ...extra.slice(0, 4 - selected.length)];
  } else if (selected.length > 5) {
    selected = selected.slice(0, 5);
  }

  // Budget filter
  if (budget && budget > 0) {
    let currentTotal = 0;
    const budgetFiltered: Accessory[] = [];
    for (const item of selected) {
      const itemCost = (item.price + item.install) * 1.18;
      if (currentTotal + itemCost <= budget || budgetFiltered.length === 0) {
        budgetFiltered.push(item);
        currentTotal += itemCost;
      }
    }
    selected = budgetFiltered;
  }

  const items = selected.map(a => ({
    accessoryId: a.id,
    name: a.name,
    category: a.category,
    price: a.price,
    install: a.install,
    quantity: 1,
    reason: `Precision engineered for ${vehicle.model} with complete factory warranty compliance.`
  }));

  const totalParts = items.reduce((s, i) => s + i.price, 0);
  const totalInstall = items.reduce((s, i) => s + i.install, 0);
  const estimatedGst = Math.round(((totalParts + totalInstall) * 18) / 100);
  const grandTotal = totalParts + totalInstall + estimatedGst;

  return {
    packageName: `${vehicle.model} ${persona.includes("Off-Road") ? "Expedition Armor" : persona.includes("Tech") ? "Executive Tech" : "All-Weather"} Package`,
    summary: `Tailored genuine accessory collection for ${vehicle.model} (${vehicle.variant}), balancing protection, cabin aesthetics, and daily road comfort.`,
    targetPersona: persona,
    items,
    salesPitch: `Every component is OEM certified with a full 3-year warranty, fitted by Mahindra trained master technicians before delivery.`,
    dealershipTip: `Offer free fitment on electronic accessories if customer confirms vehicle booking within 48 hours.`,
    totalParts,
    totalInstall,
    estimatedGst,
    grandTotal,
    isAiGenerated: false
  };
}
