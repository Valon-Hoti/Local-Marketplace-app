import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { requestNotificationPermissions, sendLocalNotification } from '../lib/notifications';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Home,
  Lock,
  MessageSquare,
  PlusCircle,
  User,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { handleAuthRedirectUrl } from '../lib/auth';

import { styles } from '../constants/styles';
import { COLORS, DARK_THEME, LIGHT_THEME } from '../constants/theme';
import { checkSupportsBuyerId, supabase } from '../lib/supabase';
import { Listing, NavItem, TRANSLATIONS } from '../types/marketplace';

import { GuestPlaceholder, TabButton } from '../components/common/UIComponents';
import { AuthScreen } from '../components/screens/AuthScreen';
import { ChatListScreen } from '../components/screens/ChatListScreen';
import { ChatScreen } from '../components/screens/ChatScreen';
import { EditListingScreen } from '../components/screens/EditListingScreen';
import { HomeScreen } from '../components/screens/HomeScreen';
import { ListingDetailScreen } from '../components/screens/ListingDetailScreen';
import { ProfileScreen } from '../components/screens/ProfileScreen';
import { SellerProfileScreen } from '../components/screens/SellerProfileScreen';
import { SellScreen } from '../components/screens/SellScreen';


export default function App() {
  const homeScreenRef = useRef<any>(null);
  const profileScreenRef = useRef<any>(null);
  const chatListScreenRef = useRef<any>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [lang, setLang] = useState<'sq' | 'en'>('sq');

  const handleSetLang = useCallback(async (l: 'sq' | 'en') => {
    setLang(l);
    await AsyncStorage.setItem('@app_lang', l);
  }, []);

  const handleSetThemeMode = useCallback(async (mode: 'light' | 'dark') => {
    setThemeMode(mode);
    await AsyncStorage.setItem('@app_theme', mode);
  }, []);

  // NAVIGATION STATE
  const [currentTab, setCurrentTab] = useState('home');
  const [visitedTabs, setVisitedTabs] = useState<string[]>(['home']);
  const [navStack, setNavStack] = useState<NavItem[]>([]);
  const [isGuest, setIsGuest] = useState(false);

  const pushNav = useCallback((item: NavItem) => {
    setNavStack((prev) => [...prev, item]);
  }, []);

  const popNav = useCallback(() => {
    setNavStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const popped = next.pop();
      if (popped?.type === 'chat') {
        chatListScreenRef.current?.markAsRead(popped.listing.id);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!visitedTabs.includes(currentTab)) {
      setVisitedTabs((prev) => [...prev, currentTab]);
    }
  }, [currentTab, visitedTabs]);

  const t = TRANSLATIONS[lang];
  const theme = themeMode === 'light' ? LIGHT_THEME : DARK_THEME;

  const [unreadCount, setUnreadCount] = useState(0);
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
  const [newPasswordVal, setNewPasswordVal] = useState('');
  const [confirmPasswordVal, setConfirmPasswordVal] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingNewPass, setSavingNewPass] = useState(false);

  const handleSaveNewPassword = async () => {
    if (!newPasswordVal.trim() || newPasswordVal.length < 6) {
      Alert.alert(t.error, t.passwordTooShort || 'Fjalëkalimi duhet të ketë të paktën 6 karaktere.');
      return;
    }
    if (newPasswordVal !== confirmPasswordVal) {
      Alert.alert(t.error, t.passMismatch || 'Fjalëkalimet nuk përputhen.');
      return;
    }
    setSavingNewPass(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPasswordVal.trim() });
      if (error) throw error;
      Alert.alert(t.success, 'Fjalëkalimi u përditësua me sukses!');
      setShowResetPasswordModal(false);
      setNewPasswordVal('');
      setConfirmPasswordVal('');
    } catch (err: any) {
      Alert.alert(t.error, err?.message || 'Gabim gjatë përditësimit të fjalëkalimit.');
    } finally {
      setSavingNewPass(false);
    }
  };

  const fetchUnreadCount = useCallback(async (userId: string) => {
    try {
      const hasBuyerId = await checkSupportsBuyerId();
      // 1. Get my listings
      const { data: myListings } = await supabase.from('listings').select('id').eq('seller_id', userId);
      const myListingIds = myListings?.map((l) => l.id) || [];
      const myListingIdSet = new Set(myListingIds.map((id) => String(id)));

      // 2. Count unread messages where I am the seller
      let count = 0;
      if (myListingIds.length > 0) {
        const { count: sellerCount } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .in('listing_id', myListingIds)
          .neq('user_id', userId)
          .eq('is_read', false);
        count += sellerCount || 0;
      }

      // 3. Count unread messages where I am the buyer
      let buyerQuery = supabase.from('messages').select('listing_id');
      if (hasBuyerId) {
        buyerQuery = buyerQuery.or(`user_id.eq.${userId},buyer_id.eq.${userId}`);
      } else {
        buyerQuery = buyerQuery.eq('user_id', userId);
      }
      const { data: myConversations } = await buyerQuery;
      const myConvListingIds = [...new Set(myConversations?.map((m) => m.listing_id))];
      const buyerListingIds = myConvListingIds.filter((id) => !myListingIdSet.has(String(id)));

      if (buyerListingIds.length > 0) {
        let unreadBuyerQuery = supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .in('listing_id', buyerListingIds)
          .neq('user_id', userId)
          .eq('is_read', false);
        if (hasBuyerId) {
          unreadBuyerQuery = unreadBuyerQuery.eq('buyer_id', userId);
        }
        const { count: buyerCount } = await unreadBuyerQuery;
        count += buyerCount || 0;
      }

      setUnreadCount(count);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('@app_lang').then((stored) => {
      if (stored === 'sq' || stored === 'en') setLang(stored);
    });
    AsyncStorage.getItem('@app_theme').then((stored) => {
      if (stored === 'light' || stored === 'dark') setThemeMode(stored);
    });
    AsyncStorage.getItem('@is_guest').then((guestVal) => {
      if (guestVal === 'true') setIsGuest(true);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        setIsGuest(false);
        AsyncStorage.removeItem('@is_guest');
      }
      setLoading(false);
    });

    const processAuthUrl = async (url: string) => {
      const res = await handleAuthRedirectUrl(url);
      if (res?.isRecovery) {
        setShowResetPasswordModal(true);
      }
    };

    supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (session) {
        setIsGuest(false);
        AsyncStorage.removeItem('@is_guest');
        fetchUnreadCount(session.user.id);
      }
      if (event === 'PASSWORD_RECOVERY') {
        setShowResetPasswordModal(true);
      }
    });

    requestNotificationPermissions();

    // Handle OAuth & Password recovery redirect deep links (e.g. cold start and runtime events)
    Linking.getInitialURL().then((url) => {
      if (url) processAuthUrl(url);
    });

    const linkSub = Linking.addEventListener('url', (event) => {
      if (event.url) processAuthUrl(event.url);
    });

    return () => {
      linkSub.remove();
    };
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (!session?.user) return;

    const channel = supabase
      .channel('global_messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
        const newMsg = payload.new as any;
        const msgUserIdNorm = String(newMsg?.user_id || '').toLowerCase().trim();
        const myUserIdNorm = String(session.user.id || '').toLowerCase().trim();
        if (msgUserIdNorm === myUserIdNorm) return; // Ignore my own messages

        // Check if I am involved
        const { data: listing } = await supabase.from('listings').select('seller_id, title').eq('id', newMsg.listing_id).single();
        let isForMe = false;

        const isMeSeller = String(listing?.seller_id || '').toLowerCase().trim() === myUserIdNorm;
        if (listing && isMeSeller) {
          isForMe = true;
        } else {
          const hasBuyer = await checkSupportsBuyerId();
          if (hasBuyer && newMsg.buyer_id) {
            isForMe = String(newMsg.buyer_id).toLowerCase().trim() === myUserIdNorm;
          } else {
            const { data: myMsgs } = await supabase
              .from('messages')
              .select('_id')
              .eq('listing_id', newMsg.listing_id)
              .eq('user_id', session.user.id)
              .limit(1);
            if (myMsgs && myMsgs.length > 0) isForMe = true;
          }
        }

        if (isForMe) {
          setUnreadCount((prev) => prev + 1);
          if (Platform.OS !== 'web') {
            const notifPref = await AsyncStorage.getItem('@notifications_enabled');
            if (notifPref !== 'false') {
              sendLocalNotification(
                'Mesazh i ri',
                `Keni një mesazh të ri tek "${listing?.title || 'Produkt'}"`
              );
            }
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  const handleLoginSuccess = () => { };
  const handleGuestLogin = useCallback(async () => {
    setIsGuest(true);
    await AsyncStorage.setItem('@is_guest', 'true');
  }, []);
  const handleLogout = useCallback(async () => {
    setNavStack([]);
    setSession(null);
    setIsGuest(false);
    setCurrentTab('home');
    await AsyncStorage.removeItem('@is_guest');
    await supabase.auth.signOut();
  }, []);
  const handleReqLogin = useCallback(() => {
    Alert.alert(t.loginReq, t.loginReqDesc, [
      { text: t.cancel, style: 'cancel' },
      { text: t.loginButton, onPress: handleLogout },
    ]);
  }, [t, handleLogout]);
  const handleViewDetails = useCallback(
    (item: Listing) => {
      pushNav({ type: 'listing', listing: item });
    },
    [pushNav]
  );
  // Opens an existing conversation from the chat list — no self-check needed
  const handleOpenChat = useCallback(
    (item: Listing) => {
      if (!session?.user) {
        handleReqLogin();
        return;
      }
      pushNav({ type: 'chat', listing: item });
    },
    [pushNav, session?.user, handleReqLogin]
  );
  // Initiates a new chat from listing details — block chatting with yourself
  const handleChat = useCallback(
    (item: Listing) => {
      if (!session?.user) {
        handleReqLogin();
        return;
      }
      if (session?.user?.id && item.seller_id === session.user.id) {
        Alert.alert(t.error, t.selfChatError);
        return;
      }
      pushNav({ type: 'chat', listing: item });
    },
    [pushNav, session?.user, t, handleReqLogin]
  );
  const handleEdit = useCallback(
    (item: Listing) => {
      pushNav({ type: 'listing', listing: item, isEditing: true });
    },
    [pushNav]
  );
  const handleViewSeller = useCallback(
    (id: string) => {
      pushNav({ type: 'seller', sellerId: id });
    },
    [pushNav]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!session && !isGuest) {
    return (
      <AuthScreen
        onLoginSuccess={handleLoginSuccess}
        onGuestLogin={handleGuestLogin}
        theme={theme}
        t={t}
        lang={lang}
        setLang={handleSetLang}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.card }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <View style={[styles.content, { backgroundColor: theme.background }]}>
        <View style={{ flex: 1, display: currentTab === 'home' ? 'flex' : 'none' }}>
          <HomeScreen
            ref={homeScreenRef}
            session={session}
            onChat={handleChat}
            onViewDetails={handleViewDetails}
            theme={theme}
            t={t}
            lang={lang}
          />
        </View>
        <View style={{ flex: 1, display: currentTab === 'sell' ? 'flex' : 'none' }}>
          {visitedTabs.includes('sell') && (
            <SellScreen session={session} onSuccess={() => setCurrentTab('home')} theme={theme} t={t} onReqLogin={handleReqLogin} />
          )}
        </View>
        <View style={{ flex: 1, display: currentTab === 'chats' ? 'flex' : 'none' }}>
          {visitedTabs.includes('chats') && (
            <ChatListScreen
              ref={chatListScreenRef}
              session={session}
              onSelect={handleOpenChat}
              theme={theme}
              t={t}
              onReqLogin={handleReqLogin}
              isVisible={currentTab === 'chats'}
            />
          )}
        </View>
        <View style={{ flex: 1, display: currentTab === 'profile' ? 'flex' : 'none' }}>
          {visitedTabs.includes('profile') && (
            <ProfileScreen
              ref={profileScreenRef}
              session={session}
              onViewDetails={handleViewDetails}
              onEdit={handleEdit}
              onLogout={handleLogout}
              theme={theme}
              setThemeMode={handleSetThemeMode}
              lang={lang}
              setLang={handleSetLang}
              t={t}
              onReqLogin={handleReqLogin}
              onJoin={handleLogout}
              onProfileUpdated={() => homeScreenRef.current?.refreshData()}
            />
          )}
        </View>
      </View>

      {/* TAB BAR */}
      <View style={[styles.tabBar, { backgroundColor: theme.tabBar, borderTopColor: theme.border }]}>
        <TabButton
          icon={Home}
          label={t.tab_home}
          isActive={currentTab === 'home'}
          onPress={() => {
            if (currentTab === 'home') {
              homeScreenRef.current?.scrollToTopAndRefresh();
            }
            setCurrentTab('home');
          }}
          theme={theme}
        />
        <TabButton
          icon={PlusCircle}
          label={t.sell}
          isActive={currentTab === 'sell'}
          onPress={() => setCurrentTab('sell')}
          theme={theme}
          activeColor={theme.secondary}
        />
        <TabButton
          icon={MessageSquare}
          label={t.chats}
          isActive={currentTab === 'chats'}
          onPress={() => {
            setCurrentTab('chats');
            setUnreadCount(0);
          }}
          theme={theme}
          badge={unreadCount > 0 ? unreadCount : null}
        />
        <TabButton
          icon={User}
          label={t.profile}
          isActive={currentTab === 'profile'}
          onPress={() => setCurrentTab('profile')}
          theme={theme}
        />
      </View>

      {/* NAVIGATION MODAL STACK */}
      <Modal visible={navStack.length > 0} transparent={true} animationType="none" onRequestClose={popNav}>
        {navStack.map((item, index) => {
          const isTop = index === navStack.length - 1;
          const isVisible = index >= navStack.length - 2;
          const key = `${item.type}-${item.type === 'seller' ? item.sellerId : item.listing.id}-${index}`;
          return (
            <View
              key={key}
              style={[StyleSheet.absoluteFill, { zIndex: index }, !isVisible && { display: 'none' }]}
              pointerEvents={isTop ? 'auto' : 'none'}
            >
              {item.type === 'chat' ? (
                session?.user ? (
                  <ChatScreen
                    session={session}
                    listing={item.listing}
                    onBack={popNav}
                    onViewListingDetails={(l) => pushNav({ type: 'listing', listing: l })}
                    theme={theme}
                    t={t}
                  />
                ) : (
                  <View style={{ flex: 1, backgroundColor: theme.background }}>
                    <View
                      style={[
                        styles.headerSimple,
                        {
                          backgroundColor: theme.card,
                          borderBottomColor: theme.border,
                          paddingTop: Platform.OS === 'ios' ? 50 : 20,
                          height: Platform.OS === 'ios' ? 96 : 66,
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingHorizontal: 16,
                        },
                      ]}
                    >
                      <TouchableOpacity onPress={popNav} style={{ padding: 8 }}>
                        <ArrowLeft size={24} color={theme.text} />
                      </TouchableOpacity>
                      <Text style={[styles.headerTitle, { color: theme.text, marginLeft: 8 }]}>{t.myChats}</Text>
                    </View>
                    <GuestPlaceholder
                      t={t}
                      theme={theme}
                      onJoin={() => {
                        popNav();
                        handleReqLogin();
                      }}
                      title={t.guestChatTitle}
                      desc={t.guestChatDesc}
                      icon={MessageSquare}
                    />
                  </View>
                )
              ) : item.type === 'seller' ? (
                <SellerProfileScreen
                  sellerId={item.sellerId}
                  onBack={popNav}
                  onViewDetails={(l) => pushNav({ type: 'listing', listing: l })}
                  theme={theme}
                  t={t}
                  session={session}
                  onReqLogin={handleReqLogin}
                />
              ) : item.type === 'listing' ? (
                item.isEditing && session?.user && item.listing.seller_id === session.user.id ? (
                  <EditListingScreen
                    session={session}
                    listing={item.listing}
                    onBack={popNav}
                    onSuccess={(updatedItem) => {
                      popNav();
                      if (updatedItem) {
                        if (homeScreenRef.current) homeScreenRef.current.updateItem(updatedItem);
                        if (profileScreenRef.current) profileScreenRef.current.updateItem(updatedItem);
                        setNavStack((prev) =>
                          prev.map((n) =>
                            n.type === 'listing' && n.listing.id === updatedItem.id
                              ? { ...n, listing: { ...n.listing, ...updatedItem } }
                              : n
                          )
                        );
                      } else {
                        if (homeScreenRef.current) homeScreenRef.current.refreshData();
                        if (profileScreenRef.current) profileScreenRef.current.refreshData();
                      }
                    }}
                    theme={theme}
                    t={t}
                  />
                ) : (
                  <ListingDetailScreen
                    session={session}
                    listing={item.listing}
                    onBack={popNav}
                    onChat={handleChat}
                    onViewSeller={handleViewSeller}
                    isOwner={session?.user?.id === item.listing.seller_id}
                    theme={theme}
                    t={t}
                    onReqLogin={handleReqLogin}
                    onViewDetails={handleViewDetails}
                    onStatusChange={(id, newCondition) => {
                      if (homeScreenRef.current)
                        homeScreenRef.current.updateItem({ ...item.listing, condition: newCondition });
                      if (profileScreenRef.current)
                        profileScreenRef.current.updateItem({ ...item.listing, condition: newCondition });
                      setNavStack((prev) =>
                        prev.map((n) =>
                          n.type === 'listing' && n.listing.id === id
                            ? { ...n, listing: { ...n.listing, condition: newCondition } }
                            : n
                        )
                      );
                    }}
                  />
                )
              ) : null}
            </View>
          );
        })}
      </Modal>

      {/* Password Reset Modal from Deep Link */}
      <Modal
        visible={showResetPasswordModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowResetPasswordModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ backgroundColor: theme.card, borderRadius: 20, padding: 24, width: '100%', maxWidth: 400, borderWidth: 1, borderColor: theme.border }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Lock size={22} color={theme.primary} style={{ marginRight: 8 }} />
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: theme.text }}>Rivendos Fjalëkalimin</Text>
              </View>
              <TouchableOpacity onPress={() => setShowResetPasswordModal(false)} style={{ padding: 4 }}>
                <X size={20} color={theme.textLight} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 14, color: theme.textLight, marginBottom: 20 }}>
              Vendosni fjalëkalimin tuaj të ri për këtë llogari:
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 12, paddingHorizontal: 16, marginBottom: 14 }}>
              <TextInput
                placeholder="Fjalëkalimi i ri (min. 6 karaktere)"
                placeholderTextColor={theme.textLight}
                value={newPasswordVal}
                onChangeText={setNewPasswordVal}
                style={{ flex: 1, color: theme.text, paddingVertical: 14, fontSize: 15 }}
                secureTextEntry={!showNewPass}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowNewPass(!showNewPass)} style={{ padding: 6 }}>
                {showNewPass ? <EyeOff size={18} color={theme.textLight} /> : <Eye size={18} color={theme.textLight} />}
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 12, paddingHorizontal: 16, marginBottom: 20 }}>
              <TextInput
                placeholder="Konfirmo fjalëkalimin e ri"
                placeholderTextColor={theme.textLight}
                value={confirmPasswordVal}
                onChangeText={setConfirmPasswordVal}
                style={{ flex: 1, color: theme.text, paddingVertical: 14, fontSize: 15 }}
                secureTextEntry={!showNewPass}
                autoCapitalize="none"
              />
            </View>

            <TouchableOpacity
              onPress={handleSaveNewPassword}
              disabled={savingNewPass}
              style={{ backgroundColor: theme.primary, borderRadius: 12, padding: 15, alignItems: 'center' }}
            >
              {savingNewPass ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Ruaj Fjalëkalimin e Ri</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
