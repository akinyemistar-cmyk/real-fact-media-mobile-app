import React, { useEffect, useMemo, useState } from "react";
import { supabaseClient } from "./supabaseClient";
import {
  SafeAreaView, View, Text, ScrollView, TouchableOpacity, TextInput,
  Image, StyleSheet, StatusBar, Alert
} from "react-native";

const COLORS = { navy: "#101F3B", red: "#D92735", ink: "#172033", muted: "#687386", bg: "#F4F6F9", white: "#FFFFFF", line: "#E7EAF0" };

const INITIAL_STORIES = [];

const CATEGORIES = ["All", "Politics", "Nigeria", "Business", "World", "Entertainment", "Sports", "Investigations", "Opinion"];

export default function App() {
  const [tab, setTab] = useState("Home");
  const [stories, setStories] = useState(INITIAL_STORIES);
  const [breakingHeadline, setBreakingHeadline] = useState("Loading breaking news…");
  const [feedStatus, setFeedStatus] = useState("Connecting to REAL FACT newsroom…");
  useEffect(() => {
    let alive = true;
    async function loadStories() {
      const { data: articles, error } = await supabaseClient.from("articles").select("id,title,summary,content,featured_image,category_id,author_id,published_at,created_at").eq("status", "published").order("published_at", { ascending: false, nullsFirst: false }).limit(80);
      if (!alive) return;
      if (error) { setFeedStatus("Unable to load live news: " + error.message); return; }
      const categoryIds = [...new Set((articles || []).map(a => a.category_id).filter(Boolean))];
      const authorIds = [...new Set((articles || []).map(a => a.author_id).filter(Boolean))];
      let categories = {}, authors = {};
      if (categoryIds.length) { const r = await supabaseClient.from("categories").select("id,name").in("id", categoryIds); if (!r.error) (r.data || []).forEach(x => categories[x.id] = x.name); }
      if (authorIds.length) { const r = await supabaseClient.from("profiles").select("id,full_name").in("id", authorIds); if (!r.error) (r.data || []).forEach(x => authors[x.id] = x.full_name); }
      if (!alive) return;
      setStories((articles || []).map(a => ({ id:a.id, title:a.title, category:categories[a.category_id] || "News", summary:a.summary || "", body:a.content || "", image:a.featured_image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80", author:authors[a.author_id] || "REAL FACT Desk", date:a.published_at ? new Date(a.published_at).toLocaleDateString() : new Date(a.created_at).toLocaleDateString() })));
      setFeedStatus((articles || []).length ? "Live newsroom updates" : "No published stories yet.");
    }
    async function loadBreaking() {
      const { data, error } = await supabaseClient.from("breaking_news").select("headline,status,created_at,expired_at").eq("status", "published").order("created_at", { ascending:false }).limit(10);
      if (!alive) return;
      if (error) { setBreakingHeadline("Breaking news is temporarily unavailable."); return; }
      const active = (data || []).find(x => !x.expired_at || new Date(x.expired_at) > new Date());
      setBreakingHeadline(active?.headline || "No active breaking news at the moment.");
    }
    loadStories(); loadBreaking();
    const channel = supabaseClient.channel("real-fact-mobile-news").on("postgres_changes", { event:"*", schema:"public", table:"articles" }, loadStories).on("postgres_changes", { event:"*", schema:"public", table:"breaking_news" }, loadBreaking).subscribe();
    return () => { alive = false; supabaseClient.removeChannel(channel); };
  }, []);
  const [selected, setSelected] = useState(null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState([]);

  const filtered = useMemo(() => stories.filter(s =>
    (category === "All" || s.category === category) &&
    (s.title + " " + s.summary + " " + s.category).toLowerCase().includes(query.toLowerCase())
  ), [stories, category, query]);

  const toggleSaved = (id) => setSaved(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const openStory = (story) => setSelected(story);

  const StoryCard = ({ story, featured = false }) => (
    <TouchableOpacity style={[styles.card, featured && styles.featuredCard]} onPress={() => openStory(story)} activeOpacity={0.88}>
      <Image source={{ uri: story.image }} style={featured ? styles.featuredImage : styles.cardImage} />
      <View style={styles.cardContent}>
        <Text style={styles.category}>{story.category.toUpperCase()}</Text>
        <Text style={[styles.cardTitle, featured && styles.featuredTitle]}>{story.title}</Text>
        <Text style={styles.summary} numberOfLines={featured ? 3 : 2}>{story.summary}</Text>
        <Text style={styles.meta}>{story.author}  ·  {story.date}</Text>
      </View>
    </TouchableOpacity>
  );

  const Header = () => (
    <View style={styles.header}>
      <View>
        <Text style={styles.logo}>REAL<Text style={{ color: COLORS.red }}>FACT</Text></Text>
        <Text style={styles.tagline}>THE TRUTH. THE FACTS. THE STORIES.</Text>
      </View>
      <View style={styles.liveBadge}><View style={styles.liveDot} /><Text style={styles.liveText}>NEWS</Text></View>
    </View>
  );

  const BottomTabs = () => (
    <View style={styles.tabbar}>
      {["Home", "Explore", "Saved", "About"].map(item => (
        <TouchableOpacity key={item} onPress={() => { setSelected(null); setTab(item); }} style={styles.tabItem}>
          <Text style={[styles.tabLabel, tab === item && styles.tabActive]}>{item === "Home" ? "⌂" : item === "Explore" ? "⌕" : item === "Saved" ? "♡" : "ⓘ"}</Text>
          <Text style={[styles.tabText, tab === item && styles.tabTextActive]}>{item}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderHome = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
      <View style={styles.breaking}><Text style={styles.breakingTag}>BREAKING</Text><Text style={styles.breakingText}>{breakingHeadline}</Text></View>
      <Text style={styles.sectionEyebrow}>TOP STORY</Text>
      {stories[0] && <StoryCard story={stories[0]} featured />}
      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Latest Stories</Text><Text style={styles.sectionHint}>{feedStatus.toUpperCase()}</Text></View>
      {stories.slice(1).map(s => <StoryCard key={s.id} story={s} />)}
    </ScrollView>
  );

  const renderExplore = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
      <Text style={styles.pageTitle}>Explore the news</Text>
      <TextInput value={query} onChangeText={setQuery} placeholder="Search headlines and topics" placeholderTextColor="#8A94A5" style={styles.search} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryRow}>
        {CATEGORIES.map(c => <TouchableOpacity key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipActive]}><Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text></TouchableOpacity>)}
      </ScrollView>
      {filtered.map(s => <StoryCard key={s.id} story={s} />)}
      {!filtered.length && <Text style={styles.empty}>No stories found. Try another search or category.</Text>}
    </ScrollView>
  );

  const renderSaved = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.pageTitle}>Saved stories</Text>
      {stories.filter(s => saved.includes(s.id)).map(s => <StoryCard key={s.id} story={s} />)}
      {!saved.length && <Text style={styles.empty}>You have not saved any stories yet. Open an article and tap “Save story” to keep it here.</Text>}
    </ScrollView>
  );

  const renderAbout = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.pageTitle}>About REAL FACT</Text>
      <View style={styles.aboutCard}>
        <Text style={styles.aboutLogo}>REAL<Text style={{ color: COLORS.red }}>FACT</Text></Text>
        <Text style={styles.aboutTag}>THE TRUTH. THE FACTS. THE STORIES.</Text>
        <Text style={styles.aboutText}>REAL FACT is a digital news brand planned to cover Nigeria, Africa and the world, including politics, national affairs, business, sports, entertainment and celebrity news.</Text>
        <Text style={styles.aboutText}>Our editorial ambition is to report accurately, provide context, distinguish verified facts from allegations and correct errors transparently.</Text>
        <Text style={styles.contact}>Newsroom: realfactmedianews@gmail.com</Text>
      </View>
    </ScrollView>
  );

  const renderArticle = () => (
    <ScrollView contentContainerStyle={styles.articlePage}>
      <TouchableOpacity onPress={() => setSelected(null)} style={styles.back}><Text style={styles.backText}>‹  Back to stories</Text></TouchableOpacity>
      <Image source={{ uri: selected.image }} style={styles.articleImage} />
      <Text style={styles.category}>{selected.category.toUpperCase()}</Text>
      <Text style={styles.articleTitle}>{selected.title}</Text>
      <Text style={styles.meta}>{selected.author}  ·  {selected.date}</Text>
      <Text style={styles.articleSummary}>{selected.summary}</Text>
      <Text style={styles.articleBody}>{selected.body}</Text>
      <TouchableOpacity onPress={() => toggleSaved(selected.id)} style={styles.saveButton}>
        <Text style={styles.saveButtonText}>{saved.includes(selected.id) ? "♥  Saved" : "♡  Save story"}</Text>
      </TouchableOpacity>
      <Text style={styles.disclaimer}>Preview content: this demonstration article is sample copy, not a current news report.</Text>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />
      <Header />
      {selected ? renderArticle() : tab === "Home" ? renderHome() : tab === "Explore" ? renderExplore() : tab === "Saved" ? renderSaved() : renderAbout()}
      {!selected && <BottomTabs />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { backgroundColor: COLORS.white, paddingHorizontal: 20, paddingTop: 13, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: COLORS.line, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { color: COLORS.navy, fontSize: 30, fontWeight: "900", letterSpacing: -1.8 },
  tagline: { color: COLORS.muted, fontSize: 8, letterSpacing: 1.4, fontWeight: "700", marginTop: 3 },
  liveBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFF0F1", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.red, marginRight: 6 },
  liveText: { color: COLORS.red, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  page: { padding: 16, paddingBottom: 28 },
  breaking: { backgroundColor: COLORS.red, borderRadius: 5, padding: 11, flexDirection: "row", alignItems: "center", marginBottom: 20 },
  breakingTag: { color: COLORS.red, backgroundColor: COLORS.white, fontSize: 9, fontWeight: "900", paddingHorizontal: 7, paddingVertical: 5, marginRight: 9, overflow: "hidden" },
  breakingText: { color: COLORS.white, fontSize: 11, fontWeight: "600", flex: 1 },
  sectionEyebrow: { color: COLORS.red, fontSize: 10, letterSpacing: 1.6, fontWeight: "900", marginBottom: 9 },
  card: { backgroundColor: COLORS.white, borderRadius: 7, borderWidth: 1, borderColor: COLORS.line, overflow: "hidden", marginBottom: 14 },
  featuredCard: { marginBottom: 23 },
  cardImage: { width: "100%", height: 180, backgroundColor: "#dce2eb" },
  featuredImage: { width: "100%", height: 205, backgroundColor: "#dce2eb" },
  cardContent: { padding: 14 },
  category: { color: COLORS.red, fontSize: 9, letterSpacing: 1.2, fontWeight: "900", marginBottom: 7 },
  cardTitle: { color: COLORS.ink, fontSize: 18, fontWeight: "800", lineHeight: 23, marginBottom: 7 },
  featuredTitle: { fontSize: 22, lineHeight: 28 },
  summary: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  meta: { color: "#8791A1", fontSize: 10 },
  sectionHeader: { borderBottomWidth: 2, borderBottomColor: COLORS.navy, paddingBottom: 9, marginBottom: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { color: COLORS.ink, fontSize: 23, fontWeight: "900" },
  sectionHint: { color: COLORS.red, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  tabbar: { flexDirection: "row", backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: COLORS.line, paddingTop: 8, paddingBottom: 7, justifyContent: "space-around" },
  tabItem: { alignItems: "center", minWidth: 60 },
  tabLabel: { fontSize: 23, color: "#9AA3B1", height: 27 },
  tabActive: { color: COLORS.red },
  tabText: { fontSize: 10, color: "#8791A1", fontWeight: "600" },
  tabTextActive: { color: COLORS.navy, fontWeight: "900" },
  pageTitle: { color: COLORS.ink, fontSize: 25, fontWeight: "900", marginBottom: 16 },
  search: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 6, paddingHorizontal: 13, paddingVertical: 12, fontSize: 13, marginBottom: 13, color: COLORS.ink },
  categoryRow: { marginBottom: 16, flexGrow: 0 },
  chip: { borderWidth: 1, borderColor: COLORS.line, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8, marginRight: 7, backgroundColor: COLORS.white },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { color: COLORS.muted, fontSize: 11, fontWeight: "700" },
  chipTextActive: { color: COLORS.white },
  empty: { color: COLORS.muted, backgroundColor: COLORS.white, padding: 22, borderRadius: 6, textAlign: "center", lineHeight: 20, overflow: "hidden" },
  aboutCard: { backgroundColor: COLORS.white, borderRadius: 8, padding: 22, borderWidth: 1, borderColor: COLORS.line },
  aboutLogo: { color: COLORS.navy, fontSize: 34, fontWeight: "900", letterSpacing: -2 },
  aboutTag: { color: COLORS.muted, fontSize: 9, letterSpacing: 1.2, fontWeight: "800", marginTop: 4, marginBottom: 20 },
  aboutText: { color: COLORS.ink, fontSize: 14, lineHeight: 22, marginBottom: 14 },
  contact: { color: COLORS.red, fontWeight: "800", fontSize: 12, marginTop: 4 },
  articlePage: { padding: 16, paddingBottom: 40 },
  back: { paddingVertical: 9, marginBottom: 9 },
  backText: { color: COLORS.navy, fontWeight: "800", fontSize: 13 },
  articleImage: { width: "100%", height: 230, borderRadius: 7, marginBottom: 18, backgroundColor: "#dce2eb" },
  articleTitle: { color: COLORS.ink, fontSize: 27, fontWeight: "900", lineHeight: 34, marginBottom: 10 },
  articleSummary: { color: COLORS.muted, fontSize: 15, lineHeight: 23, marginTop: 18, marginBottom: 15, fontWeight: "600" },
  articleBody: { color: COLORS.ink, fontSize: 15, lineHeight: 26 },
  saveButton: { alignSelf: "flex-start", backgroundColor: COLORS.navy, paddingHorizontal: 17, paddingVertical: 12, borderRadius: 5, marginTop: 23 },
  saveButtonText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  disclaimer: { color: "#9AA3B1", fontSize: 10, lineHeight: 15, marginTop: 18 }
});
