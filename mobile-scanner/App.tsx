import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import type {
  DocumentHint,
  PairingPayload,
  RelayOcrResponse,
  ScannerStep,
} from './src/types';

// St. Martin's Hospital 4-Color Palette (no pure black)
const COLORS = {
  white: '#FFFFFF',
  surface: '#F4F7FA',
  charcoal900: '#1F2933',
  charcoal700: '#2D3748',
  charcoal500: '#52606D',
  border: '#CBD5E1',
  blue: '#0F4C81',
  blueTint: '#E8F1F8',
  green: '#1B7A56',
  greenTint: '#E6F4EE',
};

const DOC_OPTIONS: Array<{ id: DocumentHint; label: string }> = [
  { id: 'standard_sheet', label: 'Standard Sheet' },
  { id: 'good_samaritan_sheet', label: 'Good Sam. Sheet' },
];

function ScannerApp() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const scanLockRef = useRef(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [step, setStep] = useState<ScannerStep>('pair');
  const [qrOpen, setQrOpen] = useState(false);
  const [switchingCamera, setSwitchingCamera] = useState(false);

  const [sessionId, setSessionId] = useState('');
  const [relayUrl, setRelayUrl] = useState('http://192.168.1.100:4000');
  const [docHint, setDocHint] = useState<DocumentHint>('standard_sheet');

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraKey, setCameraKey] = useState(1);

  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [capturedBase64, setCapturedBase64] = useState<string | null>(null);
  const [capturedMimeType, setCapturedMimeType] = useState<string>('image/jpeg');

  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastResult, setLastResult] = useState<RelayOcrResponse | null>(null);
  const [capturedCount, setCapturedCount] = useState(0);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const normalizeUrl = (raw: string) => raw.trim().replace(/\/+$/, '');

  const goToCaptureStep = (delayMs: number) => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    setCameraReady(false);
    setCameraError('');
    setSwitchingCamera(true);
    // Give Android CameraX time to release the QR camera before binding the capture camera.
    transitionTimerRef.current = setTimeout(() => {
      setSwitchingCamera(false);
      setCameraKey((k) => k + 1);
      setStep('capture');
    }, delayMs);
  };

  const ensureCameraPermission = async (): Promise<boolean> => {
    if (permission?.granted) return true;
    const result = await requestPermission();
    if (!result.granted) {
      Alert.alert(
        'Camera Permission Needed',
        'Enable camera access in Android Settings to scan pairing QR codes and photograph outage sheets.'
      );
      return false;
    }
    return true;
  };

  const handleQrScanned = (result: BarcodeScanningResult) => {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    setQrOpen(false);
    setErrorMsg('');

    try {
      const parsed = JSON.parse(result.data) as Partial<PairingPayload>;
      if (!parsed.sessionId || !parsed.relayUrl) {
        throw new Error('QR code is missing sessionId or relayUrl.');
      }
      const cleanedUrl = normalizeUrl(parsed.relayUrl);
      setSessionId(parsed.sessionId.trim().toUpperCase());
      setRelayUrl(cleanedUrl);

      if (cleanedUrl.includes('127.0.0.1') || cleanedUrl.includes('localhost')) {
        setErrorMsg(
          'That QR encodes localhost (127.0.0.1). Replace the host below with your PC Wi-Fi IP (e.g., http://192.168.x.x:4000).'
        );
        return;
      }

      goToCaptureStep(500);
    } catch {
      setErrorMsg(
        'Unrecognized QR code. Open Outage OCR & App (Tab A) on the PC and scan the Pairing QR.'
      );
    }
  };

  const handleConnectManual = () => {
    setErrorMsg('');
    const cleanSession = sessionId.trim().toUpperCase();
    const cleanUrl = normalizeUrl(relayUrl);
    if (!cleanSession) {
      setErrorMsg('Enter the desk session code shown on Tab A (e.g., FD-84A2).');
      return;
    }
    if (!/^https?:\/\/.+/.test(cleanUrl)) {
      setErrorMsg('Enter a valid relay URL starting with http:// or https://.');
      return;
    }
    if (cleanUrl.includes('127.0.0.1') || cleanUrl.includes('localhost')) {
      setErrorMsg(
        'On a physical phone, 127.0.0.1 points to the phone itself. Use your PC Wi-Fi IP instead (run ipconfig on Windows).'
      );
      return;
    }
    setSessionId(cleanSession);
    setRelayUrl(cleanUrl);
    goToCaptureStep(150);
  };

  const handleOpenQrScanner = async () => {
    const ok = await ensureCameraPermission();
    if (ok) {
      scanLockRef.current = false;
      setErrorMsg('');
      setQrOpen(true);
    }
  };

  const handleReloadCamera = () => {
    setErrorMsg('');
    setCameraError('');
    setCameraReady(false);
    setCameraKey((k) => k + 1);
  };

  const handleTakePhoto = async () => {
    if (!cameraRef.current) {
      setErrorMsg('Camera is still initializing. Wait a moment or tap Reload Camera.');
      return;
    }
    setErrorMsg('');
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.35,
        base64: true,
      });
      if (photo?.uri && photo.base64) {
        setCapturedUri(photo.uri);
        setCapturedBase64(photo.base64);
        setCapturedMimeType('image/jpeg');
      } else {
        setErrorMsg('Photo captured without image data. Tap Reload Camera and retry.');
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setErrorMsg(`Capture failed: ${detail}. Tap Reload Camera or try Gallery.`);
    }
  };

  const handlePickTestImage = async () => {
    setErrorMsg('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Media library permission is required to select a test image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.35,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (!asset.base64) {
        setErrorMsg('Could not read base64 data from the selected image.');
        return;
      }
      setCapturedUri(asset.uri);
      setCapturedBase64(asset.base64);
      setCapturedMimeType(
        asset.mimeType?.startsWith('image/') ? asset.mimeType : 'image/jpeg'
      );
    }
  };

  const clearCaptured = () => {
    setCapturedUri(null);
    setCapturedBase64(null);
    setCapturedMimeType('image/jpeg');
  };

  const handleUploadSheet = async () => {
    if (!capturedBase64) {
      setErrorMsg('Capture or select a sheet photo first.');
      return;
    }
    const approxKb = Math.round((capturedBase64.length * 0.75) / 1024);
    setUploading(true);
    setUploadStatus(`Sending ~${approxKb} KB to Gemini OCR...`);
    setErrorMsg('');

    try {
      const response = await fetch(
        `${normalizeUrl(relayUrl)}/api/ocr/extract-json`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: sessionId.trim().toUpperCase(),
            source: 'mobile_qr_sync',
            docHint,
            imageBase64: capturedBase64,
            mimeType: capturedMimeType,
          }),
        }
      );

      const text = await response.text();
      if (!response.ok) {
        let message = `Relay returned HTTP ${response.status}`;
        try {
          const errJson = JSON.parse(text) as { error?: string };
          if (errJson.error) message = errJson.error;
        } catch {
          if (text) message = text;
        }
        throw new Error(message);
      }

      const data = JSON.parse(text) as RelayOcrResponse;
      setLastResult(data);
      setCapturedCount((c) => c + 1);
      clearCaptured();
      setStep('status');
    } catch (err) {
      const detail =
        err instanceof Error ? err.message : 'Unable to reach api-relay.';
      setErrorMsg(`Sync failed: ${detail}`);
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const countCheckFlags = (result: RelayOcrResponse | null) => {
    if (!result) return { okCount: 0, checkCount: 0 };
    const values = Object.values(result.fields ?? {});
    const checkCount = values.filter((f) => f.confidence === 'check').length;
    return { okCount: values.length - checkCount, checkCount };
  };

  const counts = countCheckFlags(lastResult);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>ST. MARTIN&apos;S SCANNER</Text>
          <Text style={styles.headerSub}>
            Stateless Outage Capture &middot; No Local DB
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            step !== 'pair' ? styles.statusPillLive : styles.statusPillIdle,
          ]}
        >
          <Text
            style={[
              styles.statusPillText,
              step !== 'pair'
                ? { color: COLORS.green }
                : { color: COLORS.white },
            ]}
          >
            {step === 'pair' ? 'Unpaired' : `Desk: ${sessionId}`}
          </Text>
        </View>
      </View>

      {/* SCREEN 1: PAIR WITH DESK PC */}
      {step === 'pair' && (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scrollBody}>
            {!!errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {switchingCamera ? (
              <View style={styles.card}>
                <ActivityIndicator color={COLORS.blue} />
                <Text style={[styles.helperText, { textAlign: 'center' }]}>
                  Paired to {sessionId}. Initializing sheet camera...
                </Text>
              </View>
            ) : qrOpen ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Scan Desk Pairing QR</Text>
                <Text style={styles.helperText}>
                  Point at the Pairing QR on Outage OCR &amp; App (Tab A).
                </Text>
                <View style={styles.qrFrame}>
                  <CameraView
                    style={styles.cameraPreview}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={handleQrScanned}
                    onMountError={(e) => {
                      setQrOpen(false);
                      setErrorMsg(`QR camera error: ${e.message}`);
                    }}
                  />
                </View>
                <Pressable
                  style={styles.btnOutline}
                  onPress={() => setQrOpen(false)}
                >
                  <Text style={styles.btnOutlineText}>Cancel Scan</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>1. Pair with Front Desk PC</Text>
                  <Text style={styles.helperText}>
                    This companion app only photographs paper sheets after a
                    power outage and relays them to Gemini OCR for staff review.
                    It cannot search or store patient records on this phone.
                  </Text>
                  <Pressable
                    style={styles.btnPrimary}
                    onPress={handleOpenQrScanner}
                  >
                    <Text style={styles.btnPrimaryText}>
                      Scan Pairing QR Code
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Manual Desk Pairing</Text>
                  <Text style={styles.label}>Desk Session ID (from Tab A)</Text>
                  <TextInput
                    style={styles.input}
                    value={sessionId}
                    onChangeText={setSessionId}
                    placeholder="e.g., FD-84A2"
                    placeholderTextColor={COLORS.charcoal500}
                    autoCapitalize="characters"
                  />

                  <Text style={styles.label}>PC API Relay URL (Wi-Fi IP)</Text>
                  <TextInput
                    style={styles.input}
                    value={relayUrl}
                    onChangeText={setRelayUrl}
                    placeholder="http://192.168.1.100:4000"
                    placeholderTextColor={COLORS.charcoal500}
                    autoCapitalize="none"
                    keyboardType="url"
                  />

                  <Pressable
                    style={styles.btnDark}
                    onPress={handleConnectManual}
                  >
                    <Text style={styles.btnPrimaryText}>Connect to Desk</Text>
                  </Pressable>
                </View>

                <View style={styles.noticeBox}>
                  <Text style={styles.noticeTitle}>Privacy &amp; Demo Reminder</Text>
                  <Text style={styles.noticeText}>
                    Use synthetic handwritten forms only during testing to stay
                    aligned with Ghana&apos;s Data Protection Act, 2012 (Act 843).
                  </Text>
                </View>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* SCREEN 2: CAPTURE SHEET */}
      {step === 'capture' && (
        <View style={styles.captureWrap}>
          <View style={styles.hintRow}>
            {DOC_OPTIONS.map((opt) => (
              <Pressable
                key={opt.id}
                onPress={() => setDocHint(opt.id)}
                style={[
                  styles.hintChip,
                  docHint === opt.id && styles.hintChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.hintChipText,
                    docHint === opt.id && styles.hintChipTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            ))}
            {!capturedUri && (
              <Pressable
                onPress={handleReloadCamera}
                style={[styles.hintChip, { marginLeft: 'auto' }]}
              >
                <Text style={styles.hintChipText}>Reload Camera</Text>
              </Pressable>
            )}
          </View>

          {!!errorMsg && (
            <View style={[styles.errorBox, { marginHorizontal: 14, marginBottom: 8 }]}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {capturedUri ? (
            <View style={styles.previewWrap}>
              <Image
                source={{ uri: capturedUri }}
                style={styles.previewImg}
                resizeMode="contain"
              />
              {uploading && !!uploadStatus && (
                <Text style={styles.uploadHint}>{uploadStatus}</Text>
              )}
              <View style={styles.captureActions}>
                <Pressable
                  style={[styles.btnOutline, styles.flex]}
                  disabled={uploading}
                  onPress={() => {
                    clearCaptured();
                    setErrorMsg('');
                  }}
                >
                  <Text style={styles.btnOutlineText}>Retake</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.btnGreen,
                    styles.flex,
                    uploading && { opacity: 0.65 },
                  ]}
                  disabled={uploading}
                  onPress={handleUploadSheet}
                >
                  {uploading ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.btnPrimaryText}>Send to Gemini OCR</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.cameraStage}>
              <View style={styles.cameraBox}>
                {permission?.granted ? (
                  <>
                    <CameraView
                      key={cameraKey}
                      ref={cameraRef}
                      style={styles.cameraPreview}
                      facing="back"
                      onCameraReady={() => {
                        setCameraReady(true);
                        setCameraError('');
                      }}
                      onMountError={(e) => {
                        setCameraReady(false);
                        setCameraError(
                          e.message || 'Camera surface failed to start.'
                        );
                      }}
                    />
                    {(!cameraReady || !!cameraError) && (
                      <View style={styles.cameraStatusOverlay}>
                        {cameraError ? (
                          <>
                            <Text style={styles.cameraOverlayText}>
                              {cameraError}
                            </Text>
                            <Pressable
                              style={styles.btnPrimary}
                              onPress={handleReloadCamera}
                            >
                              <Text style={styles.btnPrimaryText}>
                                Reload Camera
                              </Text>
                            </Pressable>
                          </>
                        ) : (
                          <>
                            <ActivityIndicator color={COLORS.white} />
                            <Text style={styles.cameraOverlayText}>
                              Starting camera...
                            </Text>
                          </>
                        )}
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.permissionFallback}>
                    <Text style={styles.helperText}>
                      Camera access is required to photograph outage sheets.
                    </Text>
                    <Pressable
                      style={styles.btnPrimary}
                      onPress={ensureCameraPermission}
                    >
                      <Text style={styles.btnPrimaryText}>Allow Camera</Text>
                    </Pressable>
                  </View>
                )}

                <View pointerEvents="none" style={styles.guideOverlay}>
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />
                </View>
              </View>

              <Text style={styles.guideCaption}>
                Hold the sheet upright inside the frame in good light.
              </Text>

              <View style={styles.captureFooter}>
                <Pressable
                  style={styles.btnOutline}
                  onPress={() => {
                    clearCaptured();
                    setErrorMsg('');
                    setStep('pair');
                  }}
                >
                  <Text style={styles.btnOutlineText}>Unpair</Text>
                </Pressable>
                <Pressable style={styles.shutterBtn} onPress={handleTakePhoto}>
                  <View style={styles.shutterInner} />
                </Pressable>
                <Pressable style={styles.btnOutline} onPress={handlePickTestImage}>
                  <Text style={styles.btnOutlineText}>Gallery</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      )}

      {/* SCREEN 3: SYNC STATUS */}
      {step === 'status' && (
        <ScrollView contentContainerStyle={styles.scrollBody}>
          <View style={styles.statusCard}>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>SENT TO RELAY &middot; OK</Text>
            </View>
            <Text style={styles.statusTitle}>
              Sheet {lastResult?.sheetId ?? 'OCR'} Ready for Review
            </Text>
            <Text style={styles.helperText}>
              Transferred to Front Desk session{' '}
              <Text style={styles.bold}>{sessionId}</Text> and queued inside Tab
              B (OCR Review Queue) for mandatory staff verification. The phone
              image copy has been cleared.
            </Text>

            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>
                  {lastResult?.recordType === 'good_samaritan' ? 'GS' : 'STD'}
                </Text>
                <Text style={styles.metricLabel}>Detected Type</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={[styles.metricValue, { color: COLORS.green }]}>
                  {counts.okCount}
                </Text>
                <Text style={styles.metricLabel}>Legible Fields</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{counts.checkCount}</Text>
                <Text style={styles.metricLabel}>Flagged CHECK</Text>
              </View>
            </View>

            <Text style={styles.sessionCountText}>
              Sheets synced this session: {capturedCount}
            </Text>

            <Pressable
              style={styles.btnPrimary}
              onPress={() => {
                setErrorMsg('');
                goToCaptureStep(150);
              }}
            >
              <Text style={styles.btnPrimaryText}>Scan Next Sheet</Text>
            </Pressable>

            <Pressable
              style={[styles.btnOutline, { marginTop: 10 }]}
              onPress={() => {
                setSessionId('');
                setLastResult(null);
                setErrorMsg('');
                setStep('pair');
              }}
            >
              <Text style={styles.btnOutlineText}>Switch Desk / Unpair</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ScannerApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: COLORS.surface },
  header: {
    backgroundColor: COLORS.charcoal900,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: { flexShrink: 1 },
  headerTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  headerSub: { color: '#CBD5E1', fontSize: 11, marginTop: 2 },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusPillIdle: { borderColor: '#52606D', backgroundColor: '#27323E' },
  statusPillLive: {
    borderColor: 'rgba(27,122,86,0.45)',
    backgroundColor: COLORS.greenTint,
  },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  scrollBody: { padding: 16, gap: 14 },
  card: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 16,
    gap: 10,
  },
  cardTitle: { color: COLORS.charcoal900, fontSize: 16, fontWeight: '700' },
  helperText: { color: COLORS.charcoal500, fontSize: 13, lineHeight: 19 },
  bold: { fontWeight: '700', color: COLORS.charcoal900 },
  label: {
    color: COLORS.charcoal700,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.charcoal900,
    backgroundColor: COLORS.white,
  },
  btnPrimary: {
    height: 46,
    borderRadius: 6,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnDark: {
    height: 46,
    borderRadius: 6,
    backgroundColor: COLORS.charcoal900,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  btnGreen: {
    height: 46,
    borderRadius: 6,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnPrimaryText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  btnOutline: {
    height: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnOutlineText: { color: COLORS.charcoal700, fontSize: 13, fontWeight: '600' },
  errorBox: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: COLORS.charcoal900,
    borderRadius: 6,
    padding: 10,
  },
  errorText: { color: COLORS.charcoal900, fontSize: 12, lineHeight: 17 },
  noticeBox: {
    backgroundColor: COLORS.blueTint,
    borderWidth: 1,
    borderColor: 'rgba(15,76,129,0.25)',
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  noticeTitle: { color: COLORS.blue, fontSize: 12, fontWeight: '700' },
  noticeText: { color: COLORS.charcoal700, fontSize: 12, lineHeight: 17 },
  qrFrame: {
    height: 300,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.blue,
  },
  captureWrap: { flex: 1, paddingTop: 10 },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  hintChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  hintChipActive: {
    backgroundColor: COLORS.blue,
    borderColor: COLORS.blue,
  },
  hintChipText: { fontSize: 12, fontWeight: '600', color: COLORS.charcoal700 },
  hintChipTextActive: { color: COLORS.white },
  cameraStage: { flex: 1, paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  cameraBox: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: COLORS.charcoal900,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cameraPreview: { flex: 1 },
  cameraStatusOverlay: {
    backgroundColor: 'rgba(31,41,51,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  cameraOverlayText: {
    color: COLORS.white,
    fontSize: 13,
    textAlign: 'center',
  },
  permissionFallback: {
    flex: 1,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  guideOverlay: { margin: 18 },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: COLORS.white,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  guideCaption: {
    fontSize: 12,
    color: COLORS.charcoal500,
    textAlign: 'center',
  },
  uploadHint: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.blue,
    fontWeight: '600',
  },
  captureFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  shutterBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 4,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.blue,
  },
  previewWrap: {
    flex: 1,
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 12,
  },
  previewImg: {
    flex: 1,
    backgroundColor: COLORS.charcoal900,
    borderRadius: 8,
  },
  captureActions: { flexDirection: 'row', gap: 10 },
  statusCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 20,
    gap: 12,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.greenTint,
    borderWidth: 1,
    borderColor: 'rgba(27,122,86,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusBadgeText: { color: COLORS.green, fontSize: 11, fontWeight: '700' },
  statusTitle: { color: COLORS.charcoal900, fontSize: 18, fontWeight: '700' },
  metricsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    padding: 10,
    alignItems: 'center',
  },
  metricValue: { fontSize: 18, fontWeight: '700', color: COLORS.charcoal900 },
  metricLabel: { fontSize: 10, color: COLORS.charcoal500, marginTop: 2 },
  sessionCountText: { fontSize: 12, color: COLORS.charcoal500 },
});