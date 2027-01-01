import { type IPropertyPaneConfiguration, PropertyPaneTextField } from "@microsoft/sp-property-pane";
import { BaseClientSideWebPart } from "@microsoft/sp-webpart-base";
import * as strings from "PolicyShelfWebPartStrings";
import { shelf } from "../../shelf/shelf";
import { FONT } from "../../shelf/font";
import { CSS } from "../../shelf/css";
import { fromSharePoint } from "./sharepoint";

export interface IPolicyShelfWebPartProps { library: string; signOffs: string }

/** The same bookshelf on a SharePoint page and as a tab in Teams. */
export default class PolicyShelfWebPart extends BaseClientSideWebPart<IPolicyShelfWebPartProps> {
  public render(): void {
    if (!document.getElementById("policy-shelf-style")) { const s = document.createElement("style"); s.id = "policy-shelf-style"; s.textContent = FONT + CSS; document.head.appendChild(s); }
    const box = document.createElement("div"), c = this.context; box.textContent = "Fetching the policies…"; this.domElement.replaceChildren(box);
    fromSharePoint(c.spHttpClient, c.pageContext.web.absoluteUrl, { name: c.pageContext.user.displayName, email: c.pageContext.user.email }, this.properties.library || "Policies", this.properties.signOffs || "Sign-offs")
      .then(src => { if (src.policies.length) shelf(box, src); else box.textContent = "This library is empty. Add a policy to put it on the shelf."; })
      .catch((e: Error) => { box.textContent = `Couldn't open the library (${e.message}). Check its name in this web part's settings.`; });
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return { pages: [{ header: { description: strings.PropertyPaneDescription }, groups: [{ groupFields: [PropertyPaneTextField("library", { label: strings.LibraryLabel }), PropertyPaneTextField("signOffs", { label: strings.SignOffsLabel })] }] }] };
  }
}
