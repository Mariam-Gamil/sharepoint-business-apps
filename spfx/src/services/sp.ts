import { WebPartContext } from '@microsoft/sp-webpart-base';
import { spfi, SPFx, SPFI } from '@pnp/sp';
import { IWeb, Web } from '@pnp/sp/webs';
import '@pnp/sp/lists';
import '@pnp/sp/items';
import '@pnp/sp/site-users/web';
import { PermissionKind } from '@pnp/sp/security';
import '@pnp/sp/security/list';
import '@pnp/sp/regional-settings';

let _sp: SPFI | undefined;

/**
 * Returns the shared PnPjs instance.
 * Call once with the web part context (in onInit), then without arguments everywhere else.
 */
export const getSP = (context?: WebPartContext): SPFI => {
  if (context) {
    _sp = spfi().using(SPFx(context));
  }
  if (!_sp) {
    throw new Error('PnPjs is not initialized. Call getSP(this.context) in the web part onInit first.');
  }
  return _sp;
};

/**
 * The current web, or another web on the same tenant when siteUrl is set.
 * Web([parent, url]) copies the shared instance's behaviors, so no second spfi() is created.
 */
export const getWeb = (siteUrl?: string): IWeb => {
  const sp = getSP();
  const url = (siteUrl ?? '').trim();
  return url ? Web([sp.web, url]) : sp.web;
};

/** Permission checked before showing Approve and Reject. Exported here so services never import PnPjs enums directly. */
export const EDIT_LIST_ITEMS: PermissionKind = PermissionKind.EditListItems;
