import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { studioInDevelopment } from "@/features/avyStudio/registry";
import { isDocumentService } from "@/features/avyStudio/serviceDocuments";
import CostCalculator from "@/features/avyStudio/CostCalculator";
import DigitalDesigner from "@/features/avyStudio/DigitalDesigner";
import ExpiryCalendar from "@/features/avyStudio/ExpiryCalendar";
import FreeExports from "@/features/avyStudio/FreeExports";
import ProductPassport from "@/features/avyStudio/ProductPassport";
import ServiceDocumentEditor from "@/features/avyStudio/ServiceDocumentEditor";
import TravelJournal from "@/features/avyStudio/TravelJournal";

function Editor({ service }: { service: string }) {
  const [fields, setFields] = useState<Record<string, string>>({});
  switch (service) {
    case "calculator-costuri": return <CostCalculator ro rememberOnDevice={false} />;
    case "monitorizare-expirari": return <ExpiryCalendar ro />;
    case "jurnal-calatorie": return <TravelJournal ro />;
    case "pasaport-produs": return <ProductPassport ro />;
    case "identitate-documentara": return <DigitalDesigner item={service} en={false} fields={fields} onChange={setFields} />;
    default: return isDocumentService(service) ? <ServiceDocumentEditor service={service} ro /> : null;
  }
}

export default function StudioInternalEditor({ service }: { service: string }) {
  const { isStaff, user } = useAuth();
  if (!isStaff || !user || !studioInDevelopment.has(service)) return null;
  return <FreeExports key={user.id + service}><Editor service={service} /></FreeExports>;
}
