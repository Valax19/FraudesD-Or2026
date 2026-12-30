import { Trash2, Upload } from "lucide-react";
import { soundKeys, soundLabels, isBed } from "@/lib/quiz/model";
import type { EditorProps } from "./EditorFields";
import { uploadSound } from "./importMedia";

export function SoundsForm({ bank, edit, working, notice }: EditorProps) {
  return <>
    <p className="qp-callout">Choisir les extraits puis enregistrer la banque. Chaque son est facultatif. WAV, MP3 ou autre format décodable, jusqu’à 60 s. Les ambiances et décomptes peuvent boucler.</p>
    {soundKeys.map(key => {
      const file = bank.sounds[key];
      return <div key={key} className="qp-row qp-player-title qp-sound-file">
        <div><b>{soundLabels[key]}</b>
          <p className="qp-hint">{file ? file.name + " · " + (file.ms / 1000).toFixed(1) + " s" :
            isBed(key) ? "Musique · libre" : "Libre"}</p></div>
        <div className="qp-row">
          <label className="qp-file-pick"><Upload/>{file ? "Remplacer" : "Choisir"}
            <input type="file" accept="audio/*" aria-label={soundLabels[key]} onChange={async e => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                working("Import · " + soundLabels[key]);
                const item = await uploadSound(f);
                edit(b => { b.sounds[key] = item; });
              } catch (error) { notice(error instanceof Error ? error.message : "Import impossible."); }
              finally { working(""); }
            }}/>
          </label>
          {file && <button className="qp-control" aria-label={"Retirer " + soundLabels[key]}
            onClick={() => edit(b => { delete b.sounds[key]; })}><Trash2/></button>}
        </div>
      </div>;
    })}
    <small className="qp-hint">Lecture et fondus depuis la régie. Le son sort sur la diffusion après activation.</small>
  </>;
}
