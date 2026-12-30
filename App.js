
import React, { useEffect, useMemo, useState } from "react";
import { supabaseClient } from "./supabaseClient";
import { mainSupabaseClient } from "./mainSupabaseClient";
import {
  SafeAreaView, View, Text, ScrollView, TouchableOpacity, TextInput,
  Image, StyleSheet, StatusBar, Alert, ActivityIndicator, Linking
} from "react-native";

const COLORS = {
  navy: "#101F3B",
  red: "#D92735",
  ink: "#172033",
  muted: "#687386",
  bg: "#F4F6F9",
  white: "#FFFFFF",
  line: "#E7EAF0",
  green: "#16834A"
};

const WORKER_URL =
  "https://real-fact-media-api.realfactmedia.workers.dev";

const RADIO_URL =
  "https://eu4.fastcast4u.com/start/realfactradio";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80";

const CATEGORIES = [
  "All", "Politics", "Nigeria", "Business", "World",
  "Entertainment", "Sports", "Investigations", "Opinion"
];

const MEDIA_SECTIONS = [
  {
    id: "Live Broadcast",
    subtitle: "Watch Real Fact Media live",
    description: "Live news, interviews, special reports and events.",
    icon: "📺"
  },
  {
    id: "Real Fact Radio",
    subtitle: "Listen to Real Fact Radio",
    description: "News, music, discussions and radio programmes.",
    icon: "📻"
  },
  {
    id: "Podcasts",
    subtitle: "Listen to our conversations",
    description: "Interviews, discussions and special programmes.",
    icon: "🎙️"
  },
  {
    id: "Fashion Empire",
    subtitle: "Fashion and lifestyle",
    description: "Fashion news, trends, designers and lifestyle.",
    icon: "👗"
  },
  {
    id: "Movies",
    subtitle: "Film and entertainment",
    description: "Movie news, reviews and entertainment updates.",
    icon: "🎬"
  },
  {
    id: "Documentaries",
    subtitle: "Stories that matter",
    description: "Investigations, documentaries and factual storytelling.",
    icon: "🎥"
  }
];

function cleanText(value) {
  if (Array.isArray(value)) return value.join(" ");
  if (typeof value === "object" && value !== null) {
    return Object.values(value).join(" ");
  }
  return String(value || "");
}

function formatArticle(article) {
  const body = cleanText(
    article.content || article.body || article.article_content || ""
  );

  const category = cleanText(
    article.category || article.categories || "News"
  );

  const image =
    article.image_url ||
    article.featured_image ||
    article.image ||
    FALLBACK_IMAGE;

  const dateValue =
    article.published_at ||
    article.created_at ||
    article.date;

  return {
    id: article.id || article.slug || article.title,
    title: article.title || "Untitled article",
    category,
    summary: cleanText(
      article.summary || article.excerpt ||
      body.replace(/<[^>]*>/g, "").slice(0, 180)
    ),
    body,
    image,
    author: article.author_name || "REAL FACT Desk",
    date: dateValue
      ? new Date(dateValue).toLocaleDateString()
      : ""
  };
}

function matchesMediaSection(story, section) {
  const category = String(story.category || "").toLowerCase();
  const title = String(story.title || "").toLowerCase();
  const content = String(story.summary || "").toLowerCase();

  const text = `${category} ${title} ${content}`;

  const terms = {
    "Fashion Empire": [
      "fashion", "style", "lifestyle", "designer", "beauty"
    ],
    Movies: [
      "movie", "movies", "film", "cinema", "nollywood",
      "hollywood", "actor", "actress"
    ],
    Documentaries: [
      "documentary", "documentaries", "investigation",
      "investigative film"
    ],
    Podcasts: [
      "podcast", "interview", "discussion", "audio programme"
    ]
  };

  return (terms[section] || []).some(term => text.includes(term));
}

export default function App() {
  const [tab, setTab] = useState("Home");
  const [stories, setStories] = useState([]);
  const [breakingHeadline, setBreakingHeadline] =
    useState("Loading breaking news…");
  const [feedStatus, setFeedStatus] =
    useState("Connecting to REAL FACT newsroom…");

  const [selected, setSelected] = useState(null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState([]);

  // Media Hub navigation
  const [mediaSection, setMediaSection] = useState(null);

  // Newsroom login and dashboard
  const [newsroomUser, setNewsroomUser] = useState(null);
  const [newsroomProfile, setNewsroomProfile] = useState(null);
  const [newsroomEmail, setNewsroomEmail] = useState("");
  const [newsroomPassword, setNewsroomPassword] = useState("");
  const [newsroomLoading, setNewsroomLoading] = useState(false);
  const [newsroomMessage, setNewsroomMessage] = useState("");

  // Journalist article editor
  const [articleTitle, setArticleTitle] = useState("");
  const [articleContent, setArticleContent] = useState("");
  const [articleCategory, setArticleCategory] = useState("Nigeria");

  // Administrator review
  const [pendingArticles, setPendingArticles] = useState([]);

  // Load public articles from the existing Cloudflare Worker
  async function refreshPublicStories() {
    try {
      setFeedStatus("Updating live newsroom…");

      const response = await fetch(`${WORKER_URL}/articles`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load articles.");
      }

      const list = Array.isArray(result)
        ? result
        : Array.isArray(result.articles)
        ? result.articles
        : [];

      setStories(list.map(formatArticle));

      setFeedStatus(
        list.length
          ? "Live newsroom updates"
          : "No published stories yet."
      );
    } catch (error) {
      setFeedStatus("Unable to load live news: " + error.message);
    }
  }

  // Breaking news comes from Main Supabase.
  async function loadBreaking() {
    try {
      const { data, error } = await mainSupabaseClient
        .from("breaking_news")
        .select("headline,status,created_at,expired_at")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;

      const active = (data || []).find(
        item =>
          !item.expired_at ||
          new Date(item.expired_at) > new Date()
      );

      setBreakingHeadline(
        active?.headline ||
        "No active breaking news at the moment."
      );
    } catch (error) {
      console.log("Breaking news:", error.message);
      setBreakingHeadline(
        "Breaking news is temporarily unavailable."
      );
    }
  }

  useEffect(() => {
    refreshPublicStories();
    loadBreaking();
  }, []);

  // Restore an existing Newsroom login
  useEffect(() => {
    let alive = true;

    async function restoreLogin() {
      const { data } = await supabaseClient.auth.getSession();
      const user = data?.session?.user;

      if (!user || !alive) return;

      const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("id,full_name,role")
        .eq("id", user.id)
        .single();

      if (!alive) return;

      if (!error && profile) {
        setNewsroomUser(user);
        setNewsroomProfile(profile);

        if (String(profile.role || "").toLowerCase() === "admin") {
          loadPendingArticles(data.session.access_token);
        }
      }
    }

    restoreLogin();

    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return stories.filter(story =>
      (category === "All" || story.category.toLowerCase() === category.toLowerCase()) &&
      (
        story.title + " " +
        story.summary + " " +
        story.category
      ).toLowerCase().includes(query.toLowerCase())
    );
  }, [stories, category, query]);

  const toggleSaved = id => {
    setSaved(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    );
  };

  const openStory = story => setSelected(story);

  // Newsroom login
  async function newsroomLogin() {
    if (!newsroomEmail.trim() || !newsroomPassword) {
      Alert.alert(
        "Missing details",
        "Enter your email and password."
      );
      return;
    }

    setNewsroomLoading(true);
    setNewsroomMessage("");

    try {
      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email: newsroomEmail.trim(),
          password: newsroomPassword
        });

      if (error) throw error;

      const user = data.user;

      const { data: profile, error: profileError } =
        await supabaseClient
          .from("profiles")
          .select("id,full_name,role")
          .eq("id", user.id)
          .single();

      if (profileError || !profile) {
        throw new Error(
          "Your Newsroom profile was not found. Contact the administrator."
        );
      }

      const role = String(profile.role || "").toLowerCase();

      if (!["journalist", "admin"].includes(role)) {
        await supabaseClient.auth.signOut();
        throw new Error(
          "Your account does not have Newsroom access."
        );
      }

      setNewsroomUser(user);
      setNewsroomProfile(profile);
      setNewsroomPassword("");

      if (role === "admin") {
        await loadPendingArticles(data.session.access_token);
      }
    } catch (error) {
      Alert.alert(
        "Login failed",
        error.message || "Please try again."
      );
    } finally {
      setNewsroomLoading(false);
    }
  }

  async function getAccessToken() {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error || !data.session?.access_token) {
      throw new Error(
        "Your session has expired. Please log in again."
      );
    }

    return data.session.access_token;
  }

  // Administrator: load articles awaiting review
  async function loadPendingArticles(existingToken) {
    try {
      const token = existingToken || await getAccessToken();

      const response = await fetch(
        `${WORKER_URL}/admin/pending`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to load pending articles."
        );
      }

      setPendingArticles(
        Array.isArray(result)
          ? result
          : result.articles || []
      );
      setNewsroomMessage("");
    } catch (error) {
      setNewsroomMessage(error.message);
    }
  }

  // Journalist: submit article for approval
  async function submitArticle() {
    if (!articleTitle.trim() || !articleContent.trim()) {
      Alert.alert(
        "Missing information",
        "Enter the article title and content."
      );
      return;
    }

    setNewsroomLoading(true);
    setNewsroomMessage("");

    try {
      const token = await getAccessToken();

      const response = await fetch(
        `${WORKER_URL}/submit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            title: articleTitle.trim(),
            content: articleContent.trim(),
            category: articleCategory.trim()
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Article submission failed."
        );
      }

      setArticleTitle("");
      setArticleContent("");
      setArticleCategory("Nigeria");

      Alert.alert(
        "Article submitted",
        "Your article has been sent to the administrator for review."
      );
    } catch (error) {
      Alert.alert("Submission failed", error.message);
    } finally {
      setNewsroomLoading(false);
    }
  }

  // Administrator: approve or reject
  async function reviewArticle(id, decision) {
    const action =
      decision === "approve" ? "approve" : "reject";

    try {
      const token = await getAccessToken();

      const response = await fetch(
        `${WORKER_URL}/admin/articles/${id}/${action}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            review_notes: ""
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Article review failed."
        );
      }

      Alert.alert(
        "Newsroom updated",
        decision === "approve"
          ? "The article has been approved."
          : "The article has been rejected."
      );

      await loadPendingArticles();

      if (decision === "approve") {
        await refreshPublicStories();
      }
    } catch (error) {
      Alert.alert("Review error", error.message);
    }
  }

  async function newsroomLogout() {
    await supabaseClient.auth.signOut();

    setNewsroomUser(null);
    setNewsroomProfile(null);
    setPendingArticles([]);
    setNewsroomMessage("");
  }

  // Open external radio player
  async function openRadio() {
    try {
      const supported = await Linking.canOpenURL(RADIO_URL);

      if (supported) {
        await Linking.openURL(RADIO_URL);
      } else {
        Alert.alert(
          "Radio unavailable",
          "Your device could not open the radio player."
        );
      }
    } catch {
      Alert.alert(
        "Radio unavailable",
        "Unable to open Real Fact Radio."
      );
    }
  }

  const ActionButton = ({
    title,
    onPress,
    color = COLORS.navy,
    disabled = false
  }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.actionButton,
        {
          backgroundColor: color,
          opacity: disabled ? 0.6 : 1
        }
      ]}
    >
      <Text style={styles.actionButtonText}>{title}</Text>
    </TouchableOpacity>
  );

  const StoryCard = ({ story, featured = false }) => (
    <TouchableOpacity
      style={[styles.card, featured && styles.featuredCard]}
      onPress={() => openStory(story)}
      activeOpacity={0.88}
    >
      <Image
        source={{ uri: story.image }}
        style={
          featured
            ? styles.featuredImage
            : styles.cardImage
        }
        resizeMode="cover"
      />

      <View style={styles.cardContent}>
        <Text style={styles.category}>
          {String(story.category).toUpperCase()}
        </Text>

        <Text
          style={[
            styles.cardTitle,
            featured && styles.featuredTitle
          ]}
        >
          {story.title}
        </Text>

        <Text
          style={styles.summary}
          numberOfLines={featured ? 3 : 2}
        >
          {story.summary}
        </Text>

        <Text style={styles.meta}>
          {story.author} · {story.date}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const Header = () => (
    <View style={styles.header}>
      <View>
        <Text style={styles.logo}>
          REAL<Text style={{ color: COLORS.red }}>FACT</Text>
        </Text>
        <Text style={styles.tagline}>
          THE TRUTH. THE FACTS. THE STORIES.
        </Text>
      </View>

      <View style={styles.liveBadge}>
        <View style={styles.liveDot} />
        <Text style={styles.liveText}>NEWS</Text>
      </View>
    </View>
  );

  const BottomTabs = () => (
    <View style={styles.tabbar}>
      {["Home", "Explore", "Saved", "About", "Newsroom"].map(item => (
        <TouchableOpacity
          key={item}
          onPress={() => {
            setSelected(null);
            setMediaSection(null);
            setTab(item);
          }}
          style={styles.tabItem}
        >
          <Text
            style={[
              styles.tabLabel,
              tab === item && styles.tabActive
            ]}
          >
            {item === "Home" ? "⌂" :
             item === "Explore" ? "⌕" :
             item === "Saved" ? "♡" :
             item === "About" ? "ⓘ" : "▣"}
          </Text>

          <Text
            style={[
              styles.tabText,
              tab === item && styles.tabTextActive
            ]}
          >
            {item}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // Media Hub landing screen
  const renderMediaHub = () => (
    <View style={styles.mediaHub}>
      <Text style={styles.pageTitle}>REAL FACT Media Hub</Text>

      <Text style={styles.mediaIntro}>
        Explore news, broadcasting, radio, podcasts, fashion,
        movies and documentaries from Real Fact Media.
      </Text>

      {MEDIA_SECTIONS.map(section => (
        <TouchableOpacity
          key={section.id}
          style={styles.mediaCard}
          onPress={() => setMediaSection(section.id)}
          activeOpacity={0.85}
        >
          <Text style={styles.mediaIcon}>{section.icon}</Text>

          <View style={styles.mediaCardText}>
            <Text style={styles.mediaTitle}>
              {section.id}
            </Text>
            <Text style={styles.mediaSubtitle}>
              {section.subtitle}
            </Text>
            <Text style={styles.mediaDescription}>
              {section.description}
            </Text>
          </View>

          <Text style={styles.mediaArrow}>›</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // Individual media section
  const renderMediaSection = () => {
    const section = MEDIA_SECTIONS.find(
      item => item.id === mediaSection
    );

    if (!section) return renderMediaHub();

    const matchingStories = stories.filter(story =>
      matchesMediaSection(story, mediaSection)
    );

    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.page}
      >
        <TouchableOpacity
          onPress={() => setMediaSection(null)}
          style={styles.back}
        >
          <Text style={styles.backText}>
            ‹ Back to Media Hub
          </Text>
        </TouchableOpacity>

        <Text style={styles.mediaSectionIcon}>
          {section.icon}
        </Text>

        <Text style={styles.pageTitle}>
          {section.id}
        </Text>

        <Text style={styles.mediaIntro}>
          {section.description}
        </Text>

        {mediaSection === "Real Fact Radio" && (
          <View style={styles.mediaFeature}>
            <Text style={styles.formHeading}>
              Listen to Real Fact Radio
            </Text>

            <Text style={styles.formDescription}>
              Connect to our existing online radio station.
            </Text>

            <ActionButton
              title="Open Real Fact Radio"
              onPress={openRadio}
              color={COLORS.red}
            />

            <Text style={styles.mediaNote}>
              Radio playback opens the station's online player.
            </Text>
          </View>
        )}

        {mediaSection === "Live Broadcast" && (
          <View style={styles.mediaFeature}>
            <Text style={styles.formHeading}>
              Live Broadcast
            </Text>

            <Text style={styles.formDescription}>
              This is the dedicated home for Real Fact Media
              live television, news bulletins, interviews and
              special events.
            </Text>

            <View style={styles.comingSoon}>
              <Text style={styles.comingSoonIcon}>📡</Text>
              <Text style={styles.comingSoonTitle}>
                Broadcast player coming soon
              </Text>
              <Text style={styles.mediaNote}>
                A live video stream or broadcast URL will be
                connected here when it is available.
              </Text>
            </View>
          </View>
        )}

        {mediaSection === "Podcasts" && (
          <View style={styles.mediaFeature}>
            <Text style={styles.formHeading}>
              Real Fact Podcasts
            </Text>

            <Text style={styles.formDescription}>
              Podcast articles and programme announcements
              published on the website can appear below.
              Audio playback can be connected when episode
              audio files are available.
            </Text>
          </View>
        )}

        {[
          "Fashion Empire",
          "Movies",
          "Documentaries"
        ].includes(mediaSection) && (
          <View style={styles.mediaFeature}>
            <Text style={styles.formHeading}>
              Latest {mediaSection} Updates
            </Text>

            <Text style={styles.formDescription}>
              Published website articles matching this section
              will appear here.
            </Text>
          </View>
        )}

        {matchingStories.map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

        {!matchingStories.length && (
          <Text style={styles.empty}>
            No published content is available in this section yet.
            When matching content is published on the website,
            it can appear here automatically through the connected
            news feed.
          </Text>
        )}
      </ScrollView>
    );
  };

  const renderHome = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.page}
    >
      <View style={styles.breaking}>
        <Text style={styles.breakingTag}>BREAKING</Text>
        <Text style={styles.breakingText}>
          {breakingHeadline}
        </Text>
      </View>

      <Text style={styles.sectionEyebrow}>
        TOP STORY
      </Text>

      {stories[0] && (
        <StoryCard story={stories[0]} featured />
      )}

      <TouchableOpacity
        style={styles.mediaHubBanner}
        onPress={() => setMediaSection("HUB")}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.mediaHubBannerTitle}>
            REAL FACT MEDIA HUB
          </Text>
          <Text style={styles.mediaHubBannerText}>
            Radio · Podcasts · Live Broadcast · Fashion · Movies
          </Text>
          <Text style={styles.mediaHubBannerLink}>
            EXPLORE ALL SIX SECTIONS ›
          </Text>
        </View>
        <Text style={styles.mediaHubBannerIcon}>▶</Text>
      </TouchableOpacity>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          Latest Stories
        </Text>
        <Text style={styles.sectionHint}>
          {feedStatus.toUpperCase()}
        </Text>
      </View>

      {stories.slice(1).map(story => (
        <StoryCard key={story.id} story={story} />
      ))}

      {!stories.length && (
        <Text style={styles.empty}>
          No published stories are available yet.
        </Text>
      )}

      <ActionButton
        title="Explore Media Hub"
        onPress={() => setMediaSection("HUB")}
      />
    </ScrollView>
  );

  const renderExplore = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.page}
    >
      <Text style={styles.pageTitle}>
        Explore the news
      </Text>

      <TouchableOpacity
        style={styles.exploreMediaButton}
        onPress={() => setMediaSection("HUB")}
      >
        <Text style={styles.exploreMediaText}>
          🎬  Explore the REAL FACT Media Hub  ›
        </Text>
      </TouchableOpacity>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search headlines and topics"
        placeholderTextColor="#8A94A5"
        style={styles.search}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryRow}
      >
        {CATEGORIES.map(item => (
          <TouchableOpacity
            key={item}
            onPress={() => setCategory(item)}
            style={[
              styles.chip,
              category === item && styles.chipActive
            ]}
          >
            <Text
              style={[
                styles.chipText,
                category === item && styles.chipTextActive
              ]}
            >
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.map(story => (
        <StoryCard key={story.id} story={story} />
      ))}

      {!filtered.length && (
        <Text style={styles.empty}>
          No stories found. Try another search or category.
        </Text>
      )}
    </ScrollView>
  );

  const renderSaved = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.pageTitle}>
        Saved stories
      </Text>

      {stories
        .filter(story => saved.includes(story.id))
        .map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

      {!saved.length && (
        <Text style={styles.empty}>
          You have not saved any stories yet. Open an article
          and tap "Save story" to keep it here.
        </Text>
      )}
    </ScrollView>
  );

  const renderAbout = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.pageTitle}>
        About REAL FACT
      </Text>

      <View style={styles.aboutCard}>
        <Text style={styles.aboutLogo}>
          REAL<Text style={{ color: COLORS.red }}>FACT</Text>
        </Text>

        <Text style={styles.aboutTag}>
          THE TRUTH. THE FACTS. THE STORIES.
        </Text>

        <Text style={styles.aboutText}>
          REAL FACT is a digital news and media brand covering
          Nigeria, Africa and the world, including politics,
          national affairs, business, sports, entertainment,
          fashion, movies and investigative journalism.
        </Text>

        <Text style={styles.aboutText}>
          Our editorial ambition is to report accurately,
          provide context, distinguish verified facts from
          allegations and correct errors transparently.
        </Text>

        <Text style={styles.contact}>
          Newsroom: realfactmedianews@gmail.com
        </Text>
      </View>
    </ScrollView>
  );

  // Newsroom login and dashboards
  const renderNewsroom = () => {
    if (!newsroomUser || !newsroomProfile) {
      return (
        <ScrollView contentContainerStyle={styles.page}>
          <Text style={styles.pageTitle}>
            REAL FACT Newsroom
          </Text>

          <View style={styles.formCard}>
            <Text style={styles.formHeading}>
              Staff Login
            </Text>

            <Text style={styles.formDescription}>
              Sign in with your registered journalist or
              administrator account.
            </Text>

            <Text style={styles.fieldLabel}>
              Email address
            </Text>

            <TextInput
              value={newsroomEmail}
              onChangeText={setNewsroomEmail}
              placeholder="Enter your newsroom email"
              placeholderTextColor="#8A94A5"
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>
              Password
            </Text>

            <TextInput
              value={newsroomPassword}
              onChangeText={setNewsroomPassword}
              placeholder="Enter your password"
              placeholderTextColor="#8A94A5"
              secureTextEntry
              style={styles.input}
            />

            <ActionButton
              title={
                newsroomLoading
                  ? "Signing in…"
                  : "Login to Newsroom"
              }
              onPress={newsroomLogin}
              disabled={newsroomLoading}
            />

            {newsroomLoading && (
              <ActivityIndicator style={{ marginTop: 14 }} />
            )}

            {!!newsroomMessage && (
              <Text style={styles.errorText}>
                {newsroomMessage}
              </Text>
            )}
          </View>

          <Text style={styles.loginNote}>
            Public readers do not need to log in.
            Newsroom access is for registered staff only.
          </Text>
        </ScrollView>
      );
    }

    const role =
      String(newsroomProfile.role || "").toLowerCase();

    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>
          Newsroom Dashboard
        </Text>

        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeText}>
            Welcome, {newsroomProfile.full_name}
          </Text>

          <Text style={styles.roleText}>
            Account: {role.toUpperCase()}
          </Text>

          <ActionButton
            title="Sign out"
            onPress={newsroomLogout}
            color={COLORS.red}
          />
        </View>

        {role === "journalist" && (
          <View style={styles.formCard}>
            <Text style={styles.formHeading}>
              Submit a News Article
            </Text>

            <Text style={styles.formDescription}>
              Write your report and send it to the administrator
              for editorial review. It will not be published
              until approved.
            </Text>

            <Text style={styles.fieldLabel}>
              Article title
            </Text>

            <TextInput
              value={articleTitle}
              onChangeText={setArticleTitle}
              placeholder="Enter article headline"
              placeholderTextColor="#8A94A5"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>
              Category
            </Text>

            <TextInput
              value={articleCategory}
              onChangeText={setArticleCategory}
              placeholder="e.g. Nigeria, Politics, Business"
              placeholderTextColor="#8A94A5"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>
              Article content
            </Text>

            <TextInput
              value={articleContent}
              onChangeText={setArticleContent}
              placeholder="Write your full news report here..."
              placeholderTextColor="#8A94A5"
              multiline
              textAlignVertical="top"
              style={[
                styles.input,
                styles.articleInput
              ]}
            />

            <ActionButton
              title={
                newsroomLoading
                  ? "Submitting…"
                  : "Submit for Approval"
              }
              onPress={submitArticle}
              disabled={newsroomLoading}
            />

            {newsroomLoading && (
              <ActivityIndicator style={{ marginTop: 14 }} />
            )}
          </View>
        )}

        {role === "admin" && (
          <View style={styles.formCard}>
            <Text style={styles.formHeading}>
              Editorial Review
            </Text>

            <Text style={styles.formDescription}>
              Review articles submitted by journalists.
            </Text>

            <ActionButton
              title="Refresh Pending Articles"
              onPress={() => loadPendingArticles()}
            />

            {!!newsroomMessage && (
              <Text style={styles.errorText}>
                {newsroomMessage}
              </Text>
            )}

            {pendingArticles.map(article => (
              <View
                key={article.id}
                style={styles.pendingCard}
              >
                <Text style={styles.pendingCategory}>
                  {article.category || "News"}
                </Text>

                <Text style={styles.pendingTitle}>
                  {article.title || "Untitled article"}
                </Text>

                <Text
                  style={styles.pendingContent}
                  numberOfLines={5}
                >
                  {article.content || ""}
                </Text>

                <View style={styles.reviewButtons}>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      title="Approve"
                      color={COLORS.green}
                      onPress={() =>
                        reviewArticle(article.id, "approve")
                      }
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <ActionButton
                      title="Reject"
                      color={COLORS.red}
                      onPress={() =>
                        reviewArticle(article.id, "reject")
                      }
                    />
                  </View>
                </View>
              </View>
            ))}

            {!pendingArticles.length && (
              <Text style={styles.empty}>
                No pending articles were found.
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderArticle = () => (
    <ScrollView contentContainerStyle={styles.articlePage}>
      <TouchableOpacity
        onPress={() => setSelected(null)}
        style={styles.back}
      >
        <Text style={styles.backText}>
          ‹ Back to stories
        </Text>
      </TouchableOpacity>

      <Image
        source={{ uri: selected.image }}
        style={styles.articleImage}
        resizeMode="cover"
      />

      <Text style={styles.category}>
        {String(selected.category).toUpperCase()}
      </Text>

      <Text style={styles.articleTitle}>
        {selected.title}
      </Text>

      <Text style={styles.meta}>
        {selected.author} · {selected.date}
      </Text>

      <Text style={styles.articleSummary}>
        {selected.summary}
      </Text>

      <Text style={styles.articleBody}>
        {selected.body}
      </Text>

      <TouchableOpacity
        onPress={() => toggleSaved(selected.id)}
        style={styles.saveButton}
      >
        <Text style={styles.saveButtonText}>
          {saved.includes(selected.id)
            ? "♥ Saved"
            : "♡ Save story"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.navy}
      />

      <Header />

      {selected ? (
        renderArticle()
      ) : mediaSection ? (
        mediaSection === "HUB"
          ? renderMediaHub()
          : renderMediaSection()
      ) : tab === "Home" ? (
        renderHome()
      ) : tab === "Explore" ? (
        renderExplore()
      ) : tab === "Saved" ? (
        renderSaved()
      ) : tab === "About" ? (
        renderAbout()
      ) : (
        renderNewsroom()
      )}

      {!selected && !mediaSection && <BottomTabs />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg
  },

  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingTop: 13,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },

  logo: {
    color: COLORS.navy,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -1.8
  },

  tagline: {
    color: COLORS.muted,
    fontSize: 8,
    letterSpacing: 1.4,
    fontWeight: "700",
    marginTop: 3
  },

  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF0F1",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.red,
    marginRight: 6
  },

  liveText: {
    color: COLORS.red,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1
  },

  page: {
    padding: 16,
    paddingBottom: 28
  },

  breaking: {
    backgroundColor: COLORS.red,
    borderRadius: 5,
    padding: 11,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20
  },

  breakingTag: {
    color: COLORS.red,
    backgroundColor: COLORS.white,
    fontSize: 9,
    fontWeight: "900",
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginRight: 9,
    overflow: "hidden"
  },

  breakingText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "600",
    flex: 1
  },

  sectionEyebrow: {
    color: COLORS.red,
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: "900",
    marginBottom: 9
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: "hidden",
    marginBottom: 14
  },

  featuredCard: {
    marginBottom: 23
  },

  cardImage: {
    width: "100%",
    height: 180,
    backgroundColor: "#dce2eb"
  },

  featuredImage: {
    width: "100%",
    height: 205,
    backgroundColor: "#dce2eb"
  },

  cardContent: {
    padding: 14
  },

  category: {
    color: COLORS.red,
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: "900",
    marginBottom: 7
  },

  cardTitle: {
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 23,
    marginBottom: 7
  },

  featuredTitle: {
    fontSize: 22,
    lineHeight: 28
  },

  summary: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10
  },

  meta: {
    color: "#8791A1",
    fontSize: 10
  },

  sectionHeader: {
    borderBottomWidth: 2,
    borderBottomColor: COLORS.navy,
    paddingBottom: 9,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },

  sectionTitle: {
    color: COLORS.ink,
    fontSize: 23,
    fontWeight: "900"
  },

  sectionHint: {
    color: COLORS.red,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1
  },

  tabbar: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 8,
    paddingBottom: 7,
    justifyContent: "space-around"
  },

  tabItem: {
    alignItems: "center",
    minWidth: 52
  },

  tabLabel: {
    fontSize: 23,
    color: "#9AA3B1",
    height: 27
  },

  tabActive: {
    color: COLORS.red
  },

  tabText: {
    fontSize: 9,
    color: "#8791A1",
    fontWeight: "600"
  },

  tabTextActive: {
    color: COLORS.navy,
    fontWeight: "900"
  },

  pageTitle: {
    color: COLORS.ink,
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 16
  },

  search: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 6,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 13,
    marginBottom: 13,
    color: COLORS.ink
  },

  categoryRow: {
    marginBottom: 16,
    flexGrow: 0
  },

  chip: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginRight: 7,
    backgroundColor: COLORS.white
  },

  chipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy
  },

  chipText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700"
  },

  chipTextActive: {
    color: COLORS.white
  },

  empty: {
    color: COLORS.muted,
    backgroundColor: COLORS.white,
    padding: 22,
    borderRadius: 6,
    textAlign: "center",
    lineHeight: 20,
    overflow: "hidden",
    marginTop: 12
  },

  aboutCard: {
    backgroundColor: COLORS.white,
    borderRadius: 8,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.line
  },

  aboutLogo: {
    color: COLORS.navy,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: -2
  },

  aboutTag: {
    color: COLORS.muted,
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: "800",
    marginTop: 4,
    marginBottom: 20
  },

  aboutText: {
    color: COLORS.ink,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 14
  },

  contact: {
    color: COLORS.red,
    fontWeight: "800",
    fontSize: 12,
    marginTop: 4
  },

  articlePage: {
    padding: 16,
    paddingBottom: 40
  },

  back: {
    paddingVertical: 9,
    marginBottom: 9
  },

  backText: {
    color: COLORS.navy,
    fontWeight: "800",
    fontSize: 13
  },

  articleImage: {
    width: "100%",
    height: 230,
    borderRadius: 7,
    marginBottom: 18,
    backgroundColor: "#dce2eb"
  },

  articleTitle: {
    color: COLORS.ink,
    fontSize: 27,
    fontWeight: "900",
    lineHeight: 34,
    marginBottom: 10
  },

  articleSummary: {
    color: COLORS.muted,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 18,
    marginBottom: 15,
    fontWeight: "600"
  },

  articleBody: {
    color: COLORS.ink,
    fontSize: 15,
    lineHeight: 26
  },

  saveButton: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.navy,
    paddingHorizontal: 17,
    paddingVertical: 12,
    borderRadius: 5,
    marginTop: 23
  },

  saveButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800"
  },

  formCard: {
    backgroundColor: COLORS.white,
    borderRadius: 8,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 16
  },

  formHeading: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 8
  },

  formDescription: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    marginBottom: 17
  },

  fieldLabel: {
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 7,
    marginTop: 8
  },

  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 6,
    padding: 12,
    fontSize: 13,
    color: COLORS.ink,
    marginBottom: 8
  },

  articleInput: {
    minHeight: 190
  },

  actionButton: {
    padding: 13,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10
  },

  actionButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "900"
  },

  loginNote: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    paddingHorizontal: 12
  },

  errorText: {
    color: COLORS.red,
    fontSize: 12,
    marginTop: 12,
    lineHeight: 18
  },

  welcomeCard: {
    backgroundColor: COLORS.white,
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 16
  },

  welcomeText: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: "900"
  },

  roleText: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: "900",
    marginTop: 5
  },

  pendingCard: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 7,
    padding: 13,
    marginTop: 16,
    backgroundColor: COLORS.bg
  },

  pendingCategory: {
    color: COLORS.red,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },

  pendingTitle: {
    color: COLORS.ink,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 7
  },

  pendingContent: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8
  },

  reviewButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8
  },

  // Media Hub styles
  mediaHub: {
    flex: 1,
    padding: 16,
    paddingBottom: 25
  },

  mediaIntro: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18
  },

  mediaCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 9,
    padding: 14,
    marginBottom: 11,
    flexDirection: "row",
    alignItems: "center"
  },

  mediaIcon: {
    fontSize: 31,
    marginRight: 13
  },

  mediaCardText: {
    flex: 1
  },

  mediaTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 3
  },

  mediaSubtitle: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 4
  },

  mediaDescription: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16
  },

  mediaArrow: {
    color: COLORS.red,
    fontSize: 27,
    fontWeight: "700",
    marginLeft: 8
  },

  mediaSectionIcon: {
    fontSize: 42,
    marginBottom: 8
  },

  mediaFeature: {
    backgroundColor: COLORS.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 17,
    marginBottom: 18
  },

  mediaNote: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 13
  },

  comingSoon: {
    backgroundColor: COLORS.bg,
    borderRadius: 7,
    padding: 18,
    alignItems: "center",
    marginTop: 8
  },

  comingSoonIcon: {
    fontSize: 37,
    marginBottom: 8
  },

  comingSoonTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: "900",
    textAlign: "center"
  },

  mediaHubBanner: {
    backgroundColor: COLORS.navy,
    borderRadius: 8,
    padding: 16,
    marginBottom: 22,
    flexDirection: "row",
    alignItems: "center"
  },

  mediaHubBannerTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 5
  },

  mediaHubBannerText: {
    color: "#DCE3F0",
    fontSize: 10,
    lineHeight: 16
  },

  mediaHubBannerLink: {
    color: "#FFD4D8",
    fontSize: 10,
    fontWeight: "900",
    marginTop: 9
  },

  mediaHubBannerIcon: {
    color: COLORS.white,
    fontSize: 25,
    marginLeft: 10
  },

  exploreMediaButton: {
    backgroundColor: COLORS.navy,
    borderRadius: 7,
    padding: 14,
    marginBottom: 15
  },

  exploreMediaText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "900"
  }
});
