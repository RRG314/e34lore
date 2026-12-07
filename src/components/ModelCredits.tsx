import notices from "../../data/model-notices.json";
import type { ReferenceModel } from "../digital-twin/public/model";
import { DocumentLink } from "./DocumentLink";

type CreditModel = Pick<ReferenceModel, "id" | "credit" | "credits">;
export function modelNotice(id: string) {
  return notices[id as keyof typeof notices] ?? null;
}

export function ModelCredits({model, referenceId}: {model?: CreditModel | null; referenceId?: string}) {
  const notice = modelNotice(referenceId || model?.id || "");
  const credits = notice
    ? [notice, ...(model?.credits || []).filter(credit => credit.url !== notice.url)]
    : model ? [model.credit, ...(model.credits || [])] : [];
  return <div className="model-credits">
    {credits.filter((credit, index, all) => all.findIndex(other => other.url === credit.url) === index).map(credit => <p key={credit.url}>
      {"title" in credit && typeof credit.title === "string" && <><DocumentLink href={credit.url}>{credit.title}</DocumentLink> by </>}
      <DocumentLink href={credit.url}>{credit.author}</DocumentLink> · <DocumentLink href={credit.licenseUrl}>{credit.license}</DocumentLink>.
    </p>)}
    {notice && <p>{notice.changes}</p>}
  </div>;
}
