/* API Google Drive v3 : requêtes, envois et téléchargements. */
(function () {
  const API = 'https://www.googleapis.com/drive/v3/', ENVOI = 'https://www.googleapis.com/upload/drive/v3/';
  const DOSSIER = 'application/vnd.google-apps.folder';
  const CHAMPS = 'id,name,mimeType,parents,size,modifiedTime,starred,trashed,explicitlyTrashed,appProperties,md5Checksum,createdTime,description,shared';
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const LIMITE = /rateLimitExceeded|userRateLimitExceeded|backendError/;

  async function erreur(r) {
    const d = await r.json().catch(() => ({})), raison = (((d.error || {}).errors || [])[0] || {}).reason || '';
    const M = { storageQuotaExceeded: 'Ton Google Drive est plein.', cannotDownloadAbusiveFile: 'Google signale ce fichier comme dangereux et bloque son téléchargement.', notFound: 'Ce fichier n\'existe plus sur Google Drive.' };
    const e = new CF.Erreur(raison || 'HTTP' + r.status, M[raison] || 'Google Drive a répondu une erreur (' + r.status + ').'); e.statut = r.status; return e;
  }
  // Réessaie les coupures et les limites de débit ; renouvelle l'accès s'il a expiré
  async function appel(url, o = {}) {
    for (let i = 0; ; i++) {
      const j = await CF.compte.jeton(o.neuf); o.neuf = false;
      let r;
      try { r = await fetch(url, { method: o.methode || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + j }, o.corps ? { 'Content-Type': 'application/json; charset=UTF-8' } : {}, o.entetes), body: o.corps ? JSON.stringify(o.corps) : undefined, signal: o.signal }); } catch (e) {
        if (e.name === 'AbortError') throw e;
        if (i >= 3 || !navigator.onLine) throw CF.compte.traduire(e);
        await pause(600 * 2 ** i); continue;
      }
      if (r.ok) return r;
      if (r.status === 401 && i < 2) { o.neuf = true; continue; }
      const e = await erreur(r);
      if (i < 4 && (r.status === 429 || r.status >= 500 || (r.status === 403 && LIMITE.test(e.code)))) { await pause(700 * 2 ** i + Math.random() * 300); continue; }
      throw e;
    }
  }
  const adr = (base, chemin, p) => base + chemin + (p ? '?' + new URLSearchParams(p) : '');
  const un = r => r.json();

  // Envoi du contenu en une fois, avec la progression ; recommence si la connexion coupe
  function pousser(url, blob, avance, signal) {
    return new Promise((ok, non) => {
      const x = new XMLHttpRequest(), stop = () => non(new DOMException('Envoi annulé', 'AbortError'));
      if (signal && signal.aborted) return stop();
      if (signal) signal.addEventListener('abort', () => { x.abort(); stop(); }, { once: true });
      x.open('PUT', url); x.upload.onprogress = e => avance(e.loaded / Math.max(1, blob.size));
      x.onload = () => { if (x.status === 200 || x.status === 201) return ok(JSON.parse(x.responseText)); const e = new CF.Erreur('ENVOI', 'Google Drive a refusé l\'envoi (' + x.status + ').'); e.statut = x.status; non(e); };
      x.onerror = () => { const e = new CF.Erreur('RESEAU', 'Envoi interrompu : vérifie ta connexion.'); e.statut = 0; non(e); };
      x.send(blob);
    });
  }
  async function envoyer({ id, meta, blob, avance = () => {}, existe, signal }) {
    for (let i = 0; ; i++) {
      try {
        const r = await appel(adr(ENVOI, existe ? 'files/' + id : 'files', { uploadType: 'resumable', fields: CHAMPS }), {
          signal, methode: existe ? 'PATCH' : 'POST', corps: existe ? {} : Object.assign({ id }, meta),
          entetes: { 'X-Upload-Content-Type': blob.type || 'application/octet-stream', 'X-Upload-Content-Length': String(blob.size) },
        });
        const url = r.headers.get('Location');
        if (!url) throw new CF.Erreur('ENVOI', 'Google Drive n\'a pas ouvert l\'envoi.');
        const f = await pousser(url, blob, avance, signal);
        if (Number(f.size) !== blob.size) throw new CF.Erreur('ENVOI', 'Le fichier reçu par Google Drive est incomplet.');
        return f;
      } catch (e) {
        // L'identifiant est choisi d'avance : si l'envoi avait abouti sans réponse, le fichier existe déjà
        if (e.statut === 409 && !existe) { const f = await un(await appel(adr(API, 'files/' + id, { fields: CHAMPS }))); if (Number(f.size) === blob.size) return f; }
        if (i >= 2 || !(e.statut === 0 || e.statut >= 500 || e.statut === 410)) throw e;
        await pause(1500 * 2 ** i);
      }
    }
  }

  CF.drive = {
    DOSSIER,
    async lister() {
      const tout = []; let page;
      do {
        const d = await un(await appel(adr(API, 'files', Object.assign({ pageSize: 1000, spaces: 'drive', q: "'me' in owners", fields: 'nextPageToken,files(' + CHAMPS + ')' }, page && { pageToken: page }))));
        tout.push(...d.files); page = d.nextPageToken;
      } while (page);
      return tout;
    },
    ids: async n => (await un(await appel(adr(API, 'files/generateIds', { count: Math.min(1000, n), space: 'drive' })))).ids,
    async creerDossier(id, nom, parent, props) {
      try { return await un(await appel(adr(API, 'files', { fields: CHAMPS }), { methode: 'POST', corps: Object.assign({ id, name: nom, mimeType: DOSSIER, appProperties: props }, parent && { parents: [parent] }) })); } catch (e) { if (e.statut !== 409) throw e; }
    },
    modifier: (id, corps, p) => appel(adr(API, 'files/' + id, Object.assign({ fields: 'id' }, p)), { methode: 'PATCH', corps }),
    async supprimer(id) { try { await appel(API + 'files/' + id, { methode: 'DELETE' }); } catch (e) { if (e.statut !== 404) throw e; } },
    telecharger: (id, signal) => appel(adr(API, 'files/' + id, { alt: 'media' }), { signal }),
    adresse: id => adr(API, 'files/' + id, { alt: 'media' }),
    envoyer,
    copier: async (de, id, name, parent) => un(await appel(adr(API, 'files/' + de + '/copy', { fields: CHAMPS }), { methode: 'POST', corps: { id, name, parents: [parent] } })),
    versions: async id => (await un(await appel(adr(API, 'files/' + id + '/revisions', { pageSize: 200, fields: 'revisions(id,modifiedTime,size)' })))).revisions || [],
    telechargerVersion: (id, v) => appel(adr(API, 'files/' + id + '/revisions/' + v, { alt: 'media' })),
    // Lien de lecture : toute personne qui l'a peut voir le fichier, sans se connecter
    partager: id => appel(adr(API, 'files/' + id + '/permissions', { fields: 'id' }), { methode: 'POST', corps: { role: 'reader', type: 'anyone' } }),
    async neplusPartager(id) { try { await appel(API + 'files/' + id + '/permissions/anyoneWithLink', { methode: 'DELETE' }); } catch (e) { if (e.statut !== 404) throw e; } },
    lien: (id, dossier) => 'https://drive.google.com/' + (dossier ? 'drive/folders/' + id : 'file/d/' + id + '/view'),
  };
})();
