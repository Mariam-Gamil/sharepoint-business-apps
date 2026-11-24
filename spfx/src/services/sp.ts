import { WebPartContext } from '@microsoft/sp-webpart-base';
import { spfi, SPFx, SPFI } from '@pnp/sp';
import '@pnp/sp/webs';
import '@pnp/sp/lists';
import '@pnp/sp/items';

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
