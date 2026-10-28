import React, { useState } from 'react';
import {
  Alert,
  Platform,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Globe, Store, Eye, EyeOff } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { AuthScreenProps } from '../../types/marketplace';
import { supabase } from '../../lib/supabase';
import { signInWithGoogle, getAuthRedirectUri } from '../../lib/auth';
import {
  checkRateLimit,
  getRemainingRateLimitTime,
  validateEmail,
  validatePassword,
  sanitizeText,
} from '../../lib/security';
import { styles } from '../../constants/styles';

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {};

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </Svg>
  );
}

export function AuthScreen({ onLoginSuccess, onGuestLogin, theme, t, lang, setLang }: AuthScreenProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [isReset, setIsReset] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleAuth = async () => {
    if (!email || !password || (!isLogin && !username)) {
      Alert.alert(t.error, t.fillFields);
      return;
    }
    if (!validateEmail(email.trim())) {
      Alert.alert(t.error, t.invalidEmail);
      return;
    }
    if (!validatePassword(password)) {
      Alert.alert(t.error, t.passwordTooShort);
      return;
    }
    if (!isLogin && password !== confirmPassword) {
      Alert.alert(t.error, t.passMismatch);
      return;
    }

    // Rate limiting: max 5 auth attempts per 60 seconds
    if (!checkRateLimit('auth_attempt', 5, 60000)) {
      const sec = getRemainingRateLimitTime('auth_attempt', 60000);
      Alert.alert(t.error, (t.rateLimitCooldown || 'Prisni {seconds}s').replace('{seconds}', String(sec)));
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        Alert.alert(t.success, t.loginSuccess);
        onLoginSuccess();
      } else {
        const cleanUsername = sanitizeText(username, 30);
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: cleanUsername } },
        });
        if (error) throw error;
        Alert.alert(t.success, t.signupSuccess);
        setIsLogin(true);
      }
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg.toLowerCase().includes('rate limit') || msg.toLowerCase().includes('rate exceeded')) {
        Alert.alert(t.error, t.rateLimitExceeded || 'Keni tejkaluar limitin e kërkesave. Ju lutem provoni përsëri më vonë.');
      } else {
        Alert.alert(t.error, msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      Alert.alert(t.error, t.fillFields);
      return;
    }
    if (!validateEmail(email.trim())) {
      Alert.alert(t.error, t.invalidEmail);
      return;
    }

    // Rate limiting: max 2 password resets per 60 seconds
    if (!checkRateLimit('reset_password', 2, 60000)) {
      const sec = getRemainingRateLimitTime('reset_password', 60000);
      Alert.alert(t.error, (t.rateLimitCooldown || 'Prisni {seconds}s').replace('{seconds}', String(sec)));
      return;
    }

    setLoading(true);
    try {
      const redirectTo = getAuthRedirectUri();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });
      if (error) throw error;
      Alert.alert(t.success, t.resetLinkSent || 'Email-i me linkun dhe kodin u dërgua! Kontrolloni emailin tuaj.');
      setResetEmailSent(true);
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg.toLowerCase().includes('rate limit') || msg.toLowerCase().includes('rate exceeded')) {
        Alert.alert(t.error, t.rateLimitExceeded || 'Keni tejkaluar limitin e dërgimit të emaileve. Ju lutem provoni përsëri pas pak kohësh.');
      } else {
        Alert.alert(t.error, msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpAndReset = async () => {
    if (!otpCode.trim() || !newPassword) {
      Alert.alert(t.error, t.fillFields || 'Ju lutem plotësoni të gjitha fushat.');
      return;
    }
    const cleanPass = newPassword.trim();
    if (!validatePassword(cleanPass)) {
      Alert.alert(t.error, t.passwordTooShort || 'Fjalëkalimi duhet të ketë të paktën 6 karaktere.');
      return;
    }
    if (cleanPass !== confirmNewPassword.trim()) {
      Alert.alert(t.error, t.passMismatch || 'Fjalëkalimet nuk përputhen.');
      return;
    }

    setLoading(true);
    try {
      const { error: otpError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otpCode.trim(),
        type: 'recovery',
      });
      if (otpError) throw otpError;

      const { error: updateError } = await supabase.auth.updateUser({
        password: cleanPass,
      });
      if (updateError) throw updateError;

      Alert.alert(t.success, 'Fjalëkalimi u ndryshua me sukses! Tani mund të kyçeni.');
      setIsReset(false);
      setResetEmailSent(false);
      setIsLogin(true);
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      Alert.alert(t.error, err?.message || 'Kodi i verifikimit është i pasaktë ose ka skaduar.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    // Rate limiting: max 3 google sign-in attempts per 60 seconds
    if (!checkRateLimit('google_auth_attempt', 3, 60000)) {
      const sec = getRemainingRateLimitTime('google_auth_attempt', 60000);
      Alert.alert(t.error, (t.rateLimitCooldown || 'Prisni {seconds}s').replace('{seconds}', String(sec)));
      return;
    }

    setGoogleLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.success) {
        Alert.alert(t.success, t.googleLoginSuccess || 'Hyrja me Google u krye me sukses!');
        onLoginSuccess();
      } else if (!res.canceled && res.error) {
        Alert.alert(t.error, res.error);
      }
    } catch (err: any) {
      Alert.alert(t.error, err?.message || t.googleLoginError || 'Gabim gjatë identifikimit me Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  if (isReset) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: theme.background }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ width: '100%', maxWidth: 400, alignSelf: 'center' }}>
            <Text style={{ fontSize: 26, fontWeight: 'bold', color: theme.text, marginBottom: 8, textAlign: 'center' }}>
              {t.resetPassword}
            </Text>
            <Text style={{ fontSize: 14, color: theme.textLight, marginBottom: 24, textAlign: 'center', lineHeight: 20 }}>
              {resetEmailSent
                ? 'Kemi dërguar email-in. Mund të klikoni linkun në email ose të shkruani kodin 6-shifror këtu:'
                : t.emailForReset}
            </Text>

            <TextInput
              placeholder={t.email}
              placeholderTextColor={theme.textLight}
              value={email}
              onChangeText={setEmail}
              style={[{ backgroundColor: theme.inputBg, color: theme.text, borderRadius: 12, padding: 16, marginBottom: 16, fontSize: 16 }, webNoOutline]}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            {resetEmailSent && (
              <>
                <TextInput
                  placeholder="Kodi nga emaili (psh. 123456)"
                  placeholderTextColor={theme.textLight}
                  value={otpCode}
                  onChangeText={setOtpCode}
                  style={[{ backgroundColor: theme.inputBg, color: theme.text, borderRadius: 12, padding: 16, marginBottom: 16, fontSize: 16 }, webNoOutline]}
                  keyboardType="number-pad"
                  autoCapitalize="none"
                />

                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 12, paddingHorizontal: 16, marginBottom: 16 }}>
                  <TextInput
                    placeholder="Fjalëkalimi i ri"
                    placeholderTextColor={theme.textLight}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    style={[{ flex: 1, color: theme.text, paddingVertical: 16, fontSize: 16 }, webNoOutline]}
                    secureTextEntry={!showNewPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity onPress={() => setShowNewPassword(!showNewPassword)} style={{ padding: 6 }}>
                    {showNewPassword ? <EyeOff size={20} color={theme.textLight} /> : <Eye size={20} color={theme.textLight} />}
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 12, paddingHorizontal: 16, marginBottom: 16 }}>
                  <TextInput
                    placeholder={t.confirmPass || 'Konfirmo fjalëkalimin e ri'}
                    placeholderTextColor={theme.textLight}
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    style={[{ flex: 1, color: theme.text, paddingVertical: 16, fontSize: 16 }, webNoOutline]}
                    secureTextEntry={!showConfirmNewPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity onPress={() => setShowConfirmNewPassword(!showConfirmNewPassword)} style={{ padding: 6 }}>
                    {showConfirmNewPassword ? <EyeOff size={20} color={theme.textLight} /> : <Eye size={20} color={theme.textLight} />}
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={handleVerifyOtpAndReset}
                  disabled={loading}
                  style={{ backgroundColor: theme.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 }}
                >
                  {loading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Përditëso Fjalëkalimin</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleResetPassword}
                  disabled={loading}
                  style={{ padding: 10, alignItems: 'center', marginBottom: 12 }}
                >
                  <Text style={{ color: theme.textLight, fontSize: 14 }}>Dërgo kodin përsëri</Text>
                </TouchableOpacity>
              </>
            )}

            {!resetEmailSent && (
              <>
                <TouchableOpacity
                  onPress={handleResetPassword}
                  disabled={loading}
                  style={{ backgroundColor: theme.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 14 }}
                >
                  {loading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>{t.sendResetLink}</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setResetEmailSent(true)}
                  style={{ padding: 8, alignItems: 'center', marginBottom: 14 }}
                >
                  <Text style={{ color: theme.primary, fontSize: 14, fontWeight: '500' }}>Keni tashmë kodin? Shkruajeni këtu</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              onPress={() => {
                setIsReset(false);
                setResetEmailSent(false);
                setIsLogin(true);
              }}
              style={{ alignItems: 'center', padding: 8 }}
            >
              <Text style={{ color: theme.primary, fontWeight: '600', fontSize: 15 }}>{t.backToLogin}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, zIndex: 10 }}>
        {/* LANGUAGE SWITCHER */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 20, padding: 3 }}>
          <Globe size={15} color={theme.textLight} style={{ marginLeft: 6, marginRight: 4 }} />
          <TouchableOpacity
            onPress={() => setLang('sq')}
            style={{
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 14,
              backgroundColor: lang === 'sq' ? theme.primary : 'transparent',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: lang === 'sq' ? 'white' : theme.textLight }}>SQ</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setLang('en')}
            style={{
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 14,
              backgroundColor: lang === 'en' ? theme.primary : 'transparent',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: lang === 'en' ? 'white' : theme.textLight }}>EN</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={onGuestLogin} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: theme.primary, fontWeight: '600', fontSize: 16, marginRight: 4 }}>{t.guest}</Text>
          <ChevronRight size={20} color={theme.primary} />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
          {/* HEADER IMG OR LOGO */}
          <View style={{ alignItems: 'center', marginBottom: 40 }}>
            <View style={{ width: 80, height: 80, borderRadius: 20, backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <Store size={40} color="white" />
            </View>
            <Text style={[styles.logoText, { fontSize: 32, color: theme.primary, marginBottom: 8 }]}>
              NearBuy<Text style={{ color: theme.secondary }}>.</Text>
            </Text>
            <Text style={{ fontSize: 16, color: theme.textLight }}>{t.loginSubtitle}</Text>
          </View>

          <View style={{ width: '100%', maxWidth: 400, alignSelf: 'center' }}>
            <TextInput
              placeholder={t.emailOrUser}
              placeholderTextColor={theme.textLight}
              value={email}
              onChangeText={setEmail}
              style={[{ backgroundColor: theme.inputBg, color: theme.text, borderRadius: 12, padding: 16, marginBottom: 16, fontSize: 16 }, webNoOutline]}
              autoCapitalize="none"
            />
            {/* Username Field if Sign Up */}
            {!isLogin && (
              <TextInput
                placeholder={t.username}
                placeholderTextColor={theme.textLight}
                value={username}
                onChangeText={setUsername}
                style={[{ backgroundColor: theme.inputBg, color: theme.text, borderRadius: 12, padding: 16, marginBottom: 16, fontSize: 16 }, webNoOutline]}
                autoCapitalize="none"
              />
            )}

            {/* Password Field with Eye Toggle */}
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 12, paddingHorizontal: 16, marginBottom: 16 }}>
              <TextInput
                placeholder={t.password}
                placeholderTextColor={theme.textLight}
                value={password}
                onChangeText={setPassword}
                style={[{ flex: 1, color: theme.text, paddingVertical: 16, fontSize: 16 }, webNoOutline]}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={{ padding: 6 }}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                {showPassword ? <EyeOff size={20} color={theme.textLight} /> : <Eye size={20} color={theme.textLight} />}
              </TouchableOpacity>
            </View>

            {/* Confirm Password Field with Eye Toggle */}
            {!isLogin && (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 12, paddingHorizontal: 16, marginBottom: 16 }}>
                <TextInput
                  placeholder={t.confirmPass}
                  placeholderTextColor={theme.textLight}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  style={[{ flex: 1, color: theme.text, paddingVertical: 16, fontSize: 16 }, webNoOutline]}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{ padding: 6 }}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {showConfirmPassword ? <EyeOff size={20} color={theme.textLight} /> : <Eye size={20} color={theme.textLight} />}
                </TouchableOpacity>
              </View>
            )}

            {isLogin && (
              <TouchableOpacity onPress={() => setIsReset(true)} style={{ alignSelf: 'flex-end', marginBottom: 20 }}>
                <Text style={{ color: theme.primary, fontSize: 14, fontWeight: '600' }}>{t.forgotPassword}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={handleAuth}
              disabled={loading}
              style={{ backgroundColor: theme.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 16 }}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>{isLogin ? t.loginButton : t.signupButton}</Text>
              )}
            </TouchableOpacity>

            {/* Divider */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 14 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
              <Text style={{ marginHorizontal: 12, color: theme.textLight, fontSize: 13, fontWeight: '500' }}>
                {t.orDivider || 'ose vazhdoni me'}
              </Text>
              <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
            </View>

            {/* Google Sign In Button */}
            <TouchableOpacity
              onPress={handleGoogleSignIn}
              disabled={loading || googleLoading}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.card,
                borderWidth: 1,
                borderColor: theme.border,
                borderRadius: 12,
                paddingVertical: 14,
                paddingHorizontal: 16,
                marginBottom: 20,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 2,
                elevation: 1,
              }}
              activeOpacity={0.8}
            >
              {googleLoading ? (
                <ActivityIndicator color={theme.text} size="small" />
              ) : (
                <>
                  <GoogleIcon size={20} />
                  <Text style={{ color: theme.text, fontSize: 15, fontWeight: '600', marginLeft: 10 }}>
                    {t.continueWithGoogle || 'Vazhdo me Google'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={{ alignItems: 'center', marginBottom: 20 }}>
              <Text style={{ color: theme.textLight }}>{isLogin ? t.switchToSignup : t.switchToLogin}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
