import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { readBase64 } from '../lib/fileStore';
import { kindOf, mimeOf } from '../lib/files';
import type { FileItem } from '../lib/model';
import { color } from '../theme';

/** Shows a PDF or photo in the bundled offline page. That page has no network access. */
export function Viewer({ file, onFail }: { file: FileItem; onFail: () => void }) {
  const web = useRef<WebView<object>>(null);
  const [html, setHtml] = useState<string>();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let open = true;
    (async () => {
      const [page] = await Asset.loadAsync(require('../../assets/viewer.html'));
      const text = await new File(page.localUri!).text();
      if (open) setHtml(text);
    })().catch(onFail);
    return () => {
      open = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async () => {
    try {
      const data = await readBase64(file);
      web.current?.injectJavaScript(`window.show(${JSON.stringify({ kind: kindOf(file), mime: mimeOf(file), data })}); true;`);
    } catch {
      onFail();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.sunken }}>
      {html && (
        <WebView<object>
          ref={web}
          source={{ html, baseUrl: 'about:blank' }}
          // Every address is judged below; one refused by this list would open in the browser instead.
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={(r) => r.url.startsWith('about:')}
          setBuiltInZoomControls
          setDisplayZoomControls={false}
          onRenderProcessGone={onFail}
          onMessage={(e) => {
            const m = e.nativeEvent.data;
            if (m === 'ready') send();
            else if (m === 'shown') setShown(true);
            else if (m === 'failed') onFail();
          }}
          style={{ backgroundColor: color.sunken }}
        />
      )}
      {!shown && (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={color.brand} />
        </View>
      )}
    </View>
  );
}
