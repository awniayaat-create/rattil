import { estimateBytes, formatBytes, getSurah, type SurahId } from '../core';
import { useT } from '../i18n';
import { useSettings } from '../state/settings';
import { Body, Button, Card, ProgressBar, Row } from '../ui/components';
import { useSurahDownload } from './useSurahDownload';

export function DownloadBar({ surah }: { surah: SurahId }) {
  const reciterId = useSettings((st) => st.reciterId);
  return <SurahDownload key={`${surah}:${reciterId}`} surah={surah} reciterId={reciterId} />;
}

function SurahDownload({ surah, reciterId }: { surah: SurahId; reciterId: string }) {
  const s = useT();
  const dl = useSurahDownload(surah, reciterId);
  const { done, total } = dl.progress;

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Body muted>
          {dl.complete
            ? `✓ ${s.offline.downloaded}`
            : dl.running
              ? `${s.offline.downloading} ${done}/${total}`
              : `${s.offline.estimate}: ${formatBytes(estimateBytes(getSurah(surah).ayahCount - done))}`}
        </Body>
        {dl.complete ? (
          <Button kind="secondary" label={s.offline.remove} onPress={dl.remove} />
        ) : dl.running ? (
          <Button kind="secondary" label={s.offline.cancel} onPress={dl.cancel} />
        ) : (
          <Button kind="secondary" icon="⬇︎" label={s.offline.download} onPress={dl.start} />
        )}
      </Row>
      {dl.running || (done > 0 && !dl.complete) ? <ProgressBar value={total ? done / total : 0} /> : null}
      {dl.error ? <Body muted>{s.common.error}</Body> : null}
    </Card>
  );
}
