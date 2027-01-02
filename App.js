
import React, { useEffect, useMemo, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
  StatusBar,
  Alert,
  Linking,
  RefreshControl,
  ActivityIndicator
} from "react-native";
import { supabaseClient } from "./supabaseClient";

const API = "https://real-fact-media-api.realfactmedia.workers.dev";
const RADIO_URL = "https://eu4.fastcast4u.com/start/realfactradio";
const WEBSITE = "https://real-fact-media-website.realfactmedia.workers.dev/";
const NIGERIA_FEED =
  "https://raw.githubusercontent.com/akinyemistar-cmyk/real-fact-media-website/main/online-news.json";
const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";
const EMAIL = "realfactmedianews@gmail.com";

const COLORS = {
  navy: "#101F3B",
  red: "#D92735",
  yellow: "#F5C518",
  background: "#F4F6F9",
  white: "#FFFFFF",
  text: "#172033",
  muted: "#687386",
  border: "#E7EAF0",
  green: "#16834A"
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80";

const CATEGORIES = [
  "All",
  "Politics",
  "Nigeria",
  "Business",
  "World",
  "Entertainment",
  "Sports",
  "Investigations",
  "Opinion"
];

const SECTIONS = [
  "Home",
  "Latest News",
  "Breaking News",
  "International News",
  "Politics",
  "Nigeria",
  "Business",
  "World",
  "Entertainment",
  "Sports",
  "Investigations",
  "Opinion",
  "Radio",
  "Live Broadcast",
  "Podcasts",
  "Fashion Empire",
  "Documentaries",
  "Movies",
  "Advertise With Us",
  "Admin"
];

const AD_PACKAGES = [
  {
    title: "Sponsored Articles",
    price: "₦35,000",
    description:
      "Promote your brand, product or service through professionally presented sponsored articles."
  },
  {
    title: "Business Spotlight",
    price: "₦25,000",
    description:
      "Put your business in the spotlight and introduce your products and services to our audience."
  },
  {
    title: "Video Advertising",
    price: "₦50,000",
    description:
      "Showcase your brand through engaging video advertising on Real Fact Media."
  },
  {
    title: "Radio Advertising",
    price: "₦30,000",
    description:
      "Reach listeners through advertising opportunities on Real Fact Radio."
  }
];

const clean = value =>
  value === null || value === undefined ? "" : String(value).trim();

const validImage = value =>
  typeof value === "string" && /^https?:\/\//i.test(value)
    ? value
    : FALLBACK_IMAGE;

const formatDate = value => {
  if (!value) return "Latest";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Latest"
    : date.toLocaleDateString();
};

const uniqueArticles = articles => {
  const seen = new Set();

  return articles.filter(article => {
    const title = clean(article.title).toLowerCase();

    if (!title || seen.has(title)) return false;

    seen.add(title);
    return true;
  });
};

export default function App() {
  const [tab, setTab] = useState("Home");
  const [section, setSection] = useState("Home");
  const [selected, setSelected] = useState(null);

  const [stories, setStories] = useState([]);
  const [nigeriaNews, setNigeriaNews] = useState([]);
  const [internationalNews, setInternationalNews] = useState([]);

  const [feedStatus, setFeedStatus] = useState("Loading published stories...");
  const [nigeriaStatus, setNigeriaStatus] = useState("Loading Nigerian headlines...");
  const [internationalStatus, setInternationalStatus] = useState(
    "Loading international headlines..."
  );

  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [saved, setSaved] = useState([]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminMessage, setAdminMessage] = useState(
    "Sign in with your administrator account."
  );
  const [pendingArticles, setPendingArticles] = useState([]);
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewingId, setReviewingId] = useState(null);

  // Load published articles from the Real Fact Media Publishing API.
  // This includes PageCMS articles and approved journalist submissions.

  async function loadStories() {
    try {
      const response = await fetch(`${API}/articles`);
      const data = await response.json();

      if (!response.ok || !Array.isArray(data)) {
        throw new Error("Could not load published articles.");
      }

      const formatted = data.map(article => ({
        id: String(article.id),
        title: clean(article.title),
        summary: clean(article.summary),
        content: clean(article.content),
        category: clean(article.category) || "General",
        image: validImage(article.image_url),
        date: formatDate(article.published_at || article.created_at),
        author: "REAL FACT MEDIA"
      }));

      setStories(formatted);
      setFeedStatus(
        formatted.length
          ? "Live publishing feed"
          : "No published stories yet."
      );
    } catch (error) {
      setFeedStatus("Latest news temporarily unavailable.");
    }
  }

  // Nigerian breaking headlines use the same online-news.json
  // source as the Real Fact Media live website.

  async function loadNigeriaNews() {
    try {
      const response = await fetch(`${NIGERIA_FEED}?t=${Date.now()}`);

      if (!response.ok) {
        throw new Error("Nigerian news feed unavailable.");
      }

      const data = await response.json();

      const source = Array.isArray(data)
        ? data
        : Array.isArray(data.articles)
          ? data.articles
          : [];

      const filtered = source.filter(article => {
        const cat = clean(article.category).toLowerCase();
        const country = clean(
          article.country || article.sourcecountry
        ).toLowerCase();

        return (
          cat.includes("nigeria") ||
          country === "nigeria" ||
          country === "ng"
        );
      });

      const formatted = uniqueArticles(filtered)
        .slice(0, 25)
        .map((article, index) => ({
          id: String(article.id || `ng-${index}`),
          title: clean(article.title),
          summary: clean(article.summary || article.description),
          category: "Nigeria",
          image: article.image || article.image_url || null,
          url: article.url || article.link || null,
          source: clean(article.source || article.publisher) || "News Desk",
          date: formatDate(
            article.published_at ||
            article.publishedAt ||
            article.created_at
          )
        }));

      setNigeriaNews(formatted);
      setNigeriaStatus(
        formatted.length
          ? `${formatted.length} Nigerian headlines available`
          : "No Nigerian headlines available."
      );
    } catch (error) {
      setNigeriaStatus("Nigerian headlines temporarily unavailable.");
    }
  }

  // International headlines use the GDELT query configured
  // for the live Real Fact Media website.

  async function loadInternationalNews() {
    try {
      const params = new URLSearchParams({
        query: "world sourcelang:english",
        mode: "ArtList",
        format: "json",
        maxrecords: "20",
        timespan: "24h",
        sort: "DateDesc"
      });

      const response = await fetch(
        `${GDELT_URL}?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error("International news feed unavailable.");
      }

      const data = await response.json();
      const source = Array.isArray(data.articles)
        ? data.articles
        : [];

      const formatted = uniqueArticles(
        source.filter(article =>
          /^https?:\/\//i.test(clean(article.url))
        )
      )
        .slice(0, 20)
        .map((article, index) => ({
          id: `world-${index}`,
          title: clean(article.title),
          url: article.url,
          country: clean(article.sourcecountry) || "International",
          source:
            clean(article.sourceCommonName || article.domain) ||
            "International News",
          image: article.socialimage || null,
          date: formatDate(article.seendate)
        }));

      setInternationalNews(formatted);
      setInternationalStatus(
        formatted.length
          ? `${formatted.length} international headlines available`
          : "No international headlines available."
      );
    } catch (error) {
      setInternationalStatus(
        "International headlines temporarily unavailable."
      );
    }
  }

  async function refreshAll() {
    setRefreshing(true);

    await Promise.all([
      loadStories(),
      loadNigeriaNews(),
      loadInternationalNews()
    ]);

    setRefreshing(false);
  }

  useEffect(() => {
    refreshAll();

    const timer = setInterval(() => {
      loadStories();
      loadNigeriaNews();
      loadInternationalNews();
    }, 30 * 60 * 1000);

    return () => clearInterval(timer);
  }, []);
  // ADMINISTRATOR AUTHENTICATION

  async function getAccessToken() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error || !data?.session?.access_token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return data.session.access_token;
  }

  async function adminRequest(path, options = {}) {
    const token = await getAccessToken();

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    });

    let result = {};

    try {
      result = await response.json();
    } catch (error) {
      result = {};
    }

    if (!response.ok) {
      throw new Error(
        result?.error || `Request failed (${response.status}).`
      );
    }

    return result;
  }

  async function loadPendingArticles() {
    setAdminLoading(true);

    try {
      const result = await adminRequest("/admin/pending");

      if (!Array.isArray(result)) {
        throw new Error("Unexpected pending articles response.");
      }

      setPendingArticles(result);
      setAdminAuthorized(true);

      setAdminMessage(
        result.length
          ? `${result.length} article(s) awaiting review.`
          : "Administrator login successful. No pending articles."
      );
    } catch (error) {
      setAdminAuthorized(false);
      setAdminMessage(error.message);
    } finally {
      setAdminLoading(false);
    }
  }

  async function adminLogin() {
    if (!email.trim() || !password) {
      Alert.alert(
        "Login required",
        "Enter your administrator email and password."
      );
      return;
    }

    setAdminLoading(true);
    setAdminMessage("Signing in...");

    try {
      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email: email.trim(),
          password
        });

      if (error) throw error;

      if (!data?.session?.access_token) {
        throw new Error("No login session was returned.");
      }

      const result = await adminRequest("/admin/pending");

      if (!Array.isArray(result)) {
        throw new Error("Could not retrieve pending articles.");
      }

      setPendingArticles(result);
      setAdminAuthorized(true);
      setPassword("");

      setAdminMessage(
        result.length
          ? `${result.length} article(s) awaiting review.`
          : "Administrator login successful. No pending articles."
      );
    } catch (error) {
      await supabaseClient.auth.signOut();

      setAdminAuthorized(false);
      setPendingArticles([]);
      setAdminMessage(error.message);

      Alert.alert("Administrator login", error.message);
    } finally {
      setAdminLoading(false);
    }
  }

  async function adminLogout() {
    await supabaseClient.auth.signOut();

    setAdminAuthorized(false);
    setPendingArticles([]);
    setEmail("");
    setPassword("");
    setAdminMessage("You have signed out.");
  }

  async function reviewArticle(article, action) {
    const approved = action === "approve";

    Alert.alert(
      approved ? "Approve article?" : "Reject article?",
      approved
        ? "This article will be published on Real Fact Media."
        : "This article will be rejected and will not be published.",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: approved ? "Approve" : "Reject",
          style: approved ? "default" : "destructive",

          onPress: async () => {
            setReviewingId(String(article.id));

            try {
              await adminRequest(
                `/admin/articles/${encodeURIComponent(article.id)}/${action}`,
                {
                  method: "POST",
                  body: JSON.stringify({
                    review_notes:
                      reviewNotes[String(article.id)] || null
                  })
                }
              );

              Alert.alert(
                approved ? "Published" : "Rejected",
                approved
                  ? "The article has been approved and published."
                  : "The article has been rejected."
              );

              setReviewNotes(previous => {
                const next = { ...previous };
                delete next[String(article.id)];
                return next;
              });

              await loadPendingArticles();

              if (approved) {
                await loadStories();
              }
            } catch (error) {
              Alert.alert("Review failed", error.message);
            } finally {
              setReviewingId(null);
            }
          }
        }
      ]
    );
  }

  useEffect(() => {
    let active = true;

    async function restoreAdminSession() {
      const { data } = await supabaseClient.auth.getSession();

      if (active && data?.session) {
        await loadPendingArticles();
      }
    }

    restoreAdminSession();

    return () => {
      active = false;
    };
  }, []);

  // SEARCH AND CATEGORY FILTERING

  const filteredStories = useMemo(() => {
    return stories.filter(story => {
      const categoryMatch =
        category === "All" ||
        story.category.toLowerCase() === category.toLowerCase();

      const searchable =
        `${story.title} ${story.summary} ${story.category}`.toLowerCase();

      return (
        categoryMatch &&
        searchable.includes(query.toLowerCase())
      );
    });
  }, [stories, category, query]);

  // SAVED STORIES

  function toggleSaved(id) {
    setSaved(previous =>
      previous.includes(id)
        ? previous.filter(value => value !== id)
        : [...previous, id]
    );
  }

  // NAVIGATION

  function navigate(destination) {
    setSelected(null);
    setSection(destination);

    if (
      ["Home", "Explore", "Saved", "About"].includes(destination)
    ) {
      setTab(destination);
    } else {
      setTab("Home");
    }
  }

  // OPEN EXTERNAL ARTICLES AND MEDIA LINKS

  async function openExternal(url) {
    if (!url || !/^https?:\/\//i.test(url)) {
      Alert.alert(
        "Link unavailable",
        "There is no external link available."
      );
      return;
    }

    try {
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(
        "Unable to open link",
        "Please try again."
      );
    }
  }

  // ADVERTISING EMAIL

  function sendAdvertisingEmail(packageTitle) {
    const subject = encodeURIComponent(
      `Real Fact Media - ${packageTitle}`
    );

    const body = encodeURIComponent(
      `Hello Real Fact Media,

I am interested in the ${packageTitle} advertising package.

Please provide more information about booking and payment.

Thank you.`
    );

    Linking.openURL(
      `mailto:${EMAIL}?subject=${subject}&body=${body}`
    ).catch(() => {
      Alert.alert(
        "Email unavailable",
        `Contact ${EMAIL} to book this package.`
      );
    });
  }

  // REUSABLE NEWS CARD

  function StoryCard({ story, featured = false }) {
    return (
      <TouchableOpacity
        style={[
          styles.card,
          featured && styles.featuredCard
        ]}
        activeOpacity={0.88}
        onPress={() => setSelected(story)}
      >
        <Image
          source={{ uri: validImage(story.image) }}
          style={
            featured
              ? styles.featuredImage
              : styles.cardImage
          }
        />

        <View style={styles.cardContent}>
          <Text style={styles.category}>
            {clean(story.category).toUpperCase()}
          </Text>

          <Text
            style={[
              styles.cardTitle,
              featured && styles.featuredTitle
            ]}
          >
            {story.title}
          </Text>

          {!!story.summary && (
            <Text style={styles.summary} numberOfLines={3}>
              {story.summary}
            </Text>
          )}

          <Text style={styles.meta}>
            {story.author || "REAL FACT MEDIA"} · {story.date}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  // EXTERNAL NEWS CARD

  function ExternalCard({ article, nigeria = false }) {
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.88}
        onPress={() => {
          if (article.url) openExternal(article.url);
        }}
      >
        {!!article.image && (
          <Image
            source={{ uri: validImage(article.image) }}
            style={styles.cardImage}
          />
        )}

        <View style={styles.cardContent}>
          <Text style={styles.category}>
            {nigeria
              ? "NIGERIA"
              : clean(article.country).toUpperCase()}
          </Text>

          <Text style={styles.cardTitle}>
            {article.title}
          </Text>

          {!!article.summary && (
            <Text style={styles.summary}>
              {article.summary}
            </Text>
          )}

          <Text style={styles.meta}>
            {article.source || "News Desk"} · {article.date}
          </Text>

          {!!article.url && (
            <Text style={styles.openLink}>
              READ ORIGINAL REPORT →
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  }

  // SECTION HEADING

  function SectionHeader({ title, hint, onPress }) {
    return (
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>
            {title}
          </Text>

          {!!hint && (
            <Text style={styles.sectionHint}>
              {hint}
            </Text>
          )}
        </View>

        {!!onPress && (
          <TouchableOpacity onPress={onPress}>
            <Text style={styles.viewAll}>
              VIEW ALL →
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }
  // HOME PAGE

  function renderHome() {
    const featured = stories[0];

    return (
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshAll}
          />
        }
      >
        <View style={styles.welcomeBanner}>
          <Text style={styles.brandName}>REAL FACT MEDIA</Text>
          <Text style={styles.tagline}>
            TRUTH WITHOUT COMPROMISE
          </Text>
          <Text style={styles.welcomeText}>
            Journalism for the People
          </Text>
        </View>

        <View style={styles.searchBox}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search news and headlines..."
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
          />
        </View>

        <SectionHeader
          title="Latest News Headlines"
          hint={feedStatus}
          onPress={() => navigate("Latest News")}
        />

        {featured ? (
          <StoryCard story={featured} featured />
        ) : (
          <Text style={styles.empty}>{feedStatus}</Text>
        )}

        {stories.slice(1, 5).map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

        <SectionHeader
          title="Breaking News"
          hint={nigeriaStatus}
          onPress={() => navigate("Breaking News")}
        />

        {nigeriaNews.slice(0, 5).map(article => (
          <ExternalCard
            key={article.id}
            article={article}
            nigeria
          />
        ))}

        {!nigeriaNews.length && (
          <Text style={styles.empty}>{nigeriaStatus}</Text>
        )}

        <SectionHeader
          title="International News Headlines"
          hint={internationalStatus}
          onPress={() => navigate("International News")}
        />

        {internationalNews.slice(0, 5).map(article => (
          <ExternalCard
            key={article.id}
            article={article}
          />
        ))}

        {!internationalNews.length && (
          <Text style={styles.empty}>{internationalStatus}</Text>
        )}

        <SectionHeader
          title="Explore News Categories"
          onPress={() => navigate("Explore")}
        />

        <View style={styles.categoryGrid}>
          {CATEGORIES.filter(item => item !== "All").map(item => (
            <TouchableOpacity
              key={item}
              style={styles.categoryButton}
              onPress={() => {
                setCategory(item);
                navigate(item);
              }}
            >
              <Text style={styles.categoryButtonText}>
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <SectionHeader
          title="Advertise With Us"
          hint="Grow your brand with Real Fact Media"
          onPress={() => navigate("Advertise With Us")}
        />

        {AD_PACKAGES.map(item => (
          <View key={item.title} style={styles.adCard}>
            <Text style={styles.adTitle}>{item.title}</Text>
            <Text style={styles.adPrice}>{item.price}</Text>
            <Text style={styles.adDescription}>
              {item.description}
            </Text>

            <TouchableOpacity
              style={styles.adButton}
              onPress={() => sendAdvertisingEmail(item.title)}
            >
              <Text style={styles.adButtonText}>
                ADVERTISE NOW
              </Text>
            </TouchableOpacity>
          </View>
        ))}

        <Text style={styles.contact}>
          Advertising enquiries: {EMAIL}
        </Text>
      </ScrollView>
    );
  }

  // LATEST NEWS PAGE

  function renderLatestNews() {
    return (
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshAll}
          />
        }
      >
        <Text style={styles.pageTitle}>
          Latest News Headlines
        </Text>

        <Text style={styles.sectionHint}>
          {feedStatus}
        </Text>

        {stories.map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

        {!stories.length && (
          <Text style={styles.empty}>
            No published stories are available.
          </Text>
        )}
      </ScrollView>
    );
  }

  // BREAKING NEWS PAGE

  function renderBreakingNews() {
    return (
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshAll}
          />
        }
      >
        <Text style={styles.pageTitle}>Breaking News</Text>

        <Text style={styles.sectionHint}>
          {nigeriaStatus}
        </Text>

        {nigeriaNews.map(article => (
          <ExternalCard
            key={article.id}
            article={article}
            nigeria
          />
        ))}

        {!nigeriaNews.length && (
          <Text style={styles.empty}>
            {nigeriaStatus}
          </Text>
        )}
      </ScrollView>
    );
  }

  // INTERNATIONAL NEWS PAGE

  function renderInternationalNews() {
    return (
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshAll}
          />
        }
      >
        <Text style={styles.pageTitle}>
          International News Headlines
        </Text>

        <Text style={styles.sectionHint}>
          {internationalStatus}
        </Text>

        {internationalNews.map(article => (
          <ExternalCard
            key={article.id}
            article={article}
          />
        ))}

        {!internationalNews.length && (
          <Text style={styles.empty}>
            {internationalStatus}
          </Text>
        )}
      </ScrollView>
    );
  }

  // CATEGORY PAGE

  function renderCategory(name) {
    const matching = stories.filter(story =>
      clean(story.category).toLowerCase() === name.toLowerCase()
    );

    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>{name}</Text>

        {matching.map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

        {!matching.length && (
          <Text style={styles.empty}>
            No {name.toLowerCase()} stories are available yet.
          </Text>
        )}
      </ScrollView>
    );
  }

  // EXPLORE PAGE

  function renderExplore() {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>Explore</Text>

        <Text style={styles.sectionHint}>
          Explore the latest reports and categories from Real Fact Media.
        </Text>

        <Text style={styles.fieldLabel}>Search stories</Text>

        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Enter a headline or keyword..."
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.fieldLabel}>Choose a category</Text>

        <View style={styles.categoryGrid}>
          {CATEGORIES.map(item => (
            <TouchableOpacity
              key={item}
              style={[
                styles.categoryButton,
                category === item && styles.categoryActive
              ]}
              onPress={() => setCategory(item)}
            >
              <Text
                style={[
                  styles.categoryButtonText,
                  category === item && styles.categoryActiveText
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <SectionHeader
          title="Search Results"
          hint={`${filteredStories.length} stories found`}
        />

        {filteredStories.map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

        {!filteredStories.length && (
          <Text style={styles.empty}>
            No matching stories found.
          </Text>
        )}
      </ScrollView>
    );
  }

  // SAVED STORIES PAGE

  function renderSaved() {
    const savedStories = stories.filter(story =>
      saved.includes(story.id)
    );

    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>Saved Stories</Text>

        {savedStories.map(story => (
          <StoryCard key={story.id} story={story} />
        ))}

        {!savedStories.length && (
          <Text style={styles.empty}>
            You have not saved any stories yet.
          </Text>
        )}
      </ScrollView>
    );
  }
  // ADVERTISE WITH US PAGE

  function renderAdvertising() {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>Advertise With Us</Text>

        <Text style={styles.sectionHint}>
          Grow your brand with Real Fact Media.
          Reach audiences through our digital news platform and radio.
        </Text>

        {AD_PACKAGES.map(item => (
          <View key={item.title} style={styles.adCard}>
            <Text style={styles.adTitle}>{item.title}</Text>

            <Text style={styles.adPrice}>{item.price}</Text>

            <Text style={styles.adDescription}>
              {item.description}
            </Text>

            <TouchableOpacity
              style={styles.adButton}
              onPress={() => sendAdvertisingEmail(item.title)}
            >
              <Text style={styles.adButtonText}>
                ADVERTISE NOW
              </Text>
            </TouchableOpacity>
          </View>
        ))}

        <View style={styles.mediaCard}>
          <Text style={styles.mediaHeading}>
            Let's grow your business together.
          </Text>

          <Text style={styles.mediaDescription}>
            Contact our advertising team for availability,
            campaign details and booking.
          </Text>

          <Text style={styles.contact}>{EMAIL}</Text>
        </View>
      </ScrollView>
    );
  }

  // RADIO, LIVE BROADCAST, PODCASTS AND OTHER MEDIA

  function renderMediaSection(name) {
    const descriptions = {
      Radio: "Listen to Real Fact Radio for news, discussion and programmes.",
      "Live Broadcast": "Visit Real Fact Media for live broadcasts and special coverage.",
      Podcasts: "Explore conversations, interviews and insightful discussions.",
      "Fashion Empire": "Discover fashion, style, trends and creative talents.",
      Documentaries: "Explore documentaries and investigative visual reports.",
      Movies: "Discover movie news, reviews and entertainment updates."
    };

    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>{name}</Text>

        <View style={styles.mediaCard}>
          <Text style={styles.mediaHeading}>{name}</Text>

          <Text style={styles.mediaDescription}>
            {descriptions[name] || "Explore more from Real Fact Media."}
          </Text>

          {name === "Radio" ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => openExternal(RADIO_URL)}
            >
              <Text style={styles.primaryButtonText}>
                LISTEN TO REAL FACT RADIO
              </Text>
            </TouchableOpacity>
          ) : name === "Live Broadcast" ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => openExternal(WEBSITE)}
            >
              <Text style={styles.primaryButtonText}>
                VISIT REAL FACT MEDIA
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.empty}>
              New {name.toLowerCase()} content will appear here
              when available.
            </Text>
          )}
        </View>
      </ScrollView>
    );
  }

  // ABOUT PAGE

  function renderAbout() {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.pageTitle}>About Real Fact Media</Text>

        <View style={styles.mediaCard}>
          <Text style={styles.brandName}>REAL FACT MEDIA</Text>

          <Text style={styles.tagline}>
            TRUTH WITHOUT COMPROMISE
          </Text>

          <Text style={styles.articleBody}>
            Real Fact Media is a Nigerian digital news and media
            platform covering Nigeria and the world.

            {"\n\n"}
            Our coverage includes politics, business, world news,
            entertainment, sports and investigative journalism.

            {"\n\n"}
            We are committed to responsible journalism,
            public-interest reporting and presenting facts
            without compromise.
          </Text>

          <Text style={styles.fieldLabel}>Founder and CEO</Text>

          <Text style={styles.aboutValue}>
            Akinyemi Ibikunle Oluwalopeye
          </Text>

          <Text style={styles.fieldLabel}>Headquarters</Text>

          <Text style={styles.aboutValue}>
            Akure, Ondo State, Nigeria
          </Text>

          <Text style={styles.fieldLabel}>Contact</Text>

          <Text style={styles.aboutValue}>{EMAIL}</Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => openExternal(WEBSITE)}
          >
            <Text style={styles.primaryButtonText}>
              VISIT OUR WEBSITE
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  // ADMINISTRATOR LOGIN

  function renderAdmin() {
    if (!adminAuthorized) {
      return (
        <ScrollView
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.pageTitle}>
            Administrator Login
          </Text>

          <View style={styles.loginCard}>
            <Text style={styles.loginTitle}>
              REAL FACT MEDIA NEWSROOM
            </Text>

            <Text style={styles.loginDescription}>
              Sign in with your registered administrator account
              to review journalist submissions.
            </Text>

            <Text style={styles.fieldLabel}>
              Administrator email
            </Text>

            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Enter administrator email"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Text style={styles.fieldLabel}>Password</Text>

            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={COLORS.muted}
              secureTextEntry
            />

            <TouchableOpacity
              style={[
                styles.primaryButton,
                adminLoading && styles.disabledButton
              ]}
              disabled={adminLoading}
              onPress={adminLogin}
            >
              {adminLoading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  SIGN IN
                </Text>
              )}
            </TouchableOpacity>

            <Text style={styles.statusMessage}>
              {adminMessage}
            </Text>
          </View>
        </ScrollView>
      );
    }

    // ADMINISTRATOR DASHBOARD

    return (
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.adminHeadingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>
              Newsroom Dashboard
            </Text>

            <Text style={styles.sectionHint}>
              {adminMessage}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={adminLogout}
          >
            <Text style={styles.logoutText}>SIGN OUT</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={loadPendingArticles}
        >
          <Text style={styles.secondaryButtonText}>
            REFRESH SUBMISSIONS
          </Text>
        </TouchableOpacity>

        {pendingArticles.map(article => (
          <View
            key={String(article.id)}
            style={styles.pendingCard}
          >
            {!!(article.image_url || article.image) && (
              <Image
                source={{
                  uri: validImage(
                    article.image_url || article.image
                  )
                }}
                style={styles.cardImage}
              />
            )}

            <View style={styles.cardContent}>
              <Text style={styles.category}>
                PENDING REVIEW
              </Text>

              <Text style={styles.cardTitle}>
                {article.title || "Untitled submission"}
              </Text>

              {!!(article.summary || article.excerpt) && (
                <Text style={styles.summary}>
                  {article.summary || article.excerpt}
                </Text>
              )}

              {!!article.content && (
                <Text
                  style={styles.articlePreview}
                  numberOfLines={6}
                >
                  {article.content}
                </Text>
              )}

              <Text style={styles.meta}>
                {article.author_name ||
                  article.author_email ||
                  "Journalist submission"}
              </Text>

              <TextInput
                style={[styles.input, styles.notesInput]}
                value={reviewNotes[String(article.id)] || ""}
                onChangeText={value =>
                  setReviewNotes(previous => ({
                    ...previous,
                    [String(article.id)]: value
                  }))
                }
                placeholder="Optional review notes"
                placeholderTextColor={COLORS.muted}
                multiline
              />

              <View style={styles.reviewButtons}>
                <TouchableOpacity
                  style={[
                    styles.approveButton,
                    reviewingId === String(article.id) &&
                      styles.disabledButton
                  ]}
                  disabled={reviewingId === String(article.id)}
                  onPress={() => reviewArticle(article, "approve")}
                >
                  <Text style={styles.primaryButtonText}>
                    {reviewingId === String(article.id)
                      ? "PLEASE WAIT..."
                      : "APPROVE"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.rejectButton,
                    reviewingId === String(article.id) &&
                      styles.disabledButton
                  ]}
                  disabled={reviewingId === String(article.id)}
                  onPress={() => reviewArticle(article, "reject")}
                >
                  <Text style={styles.primaryButtonText}>
                    REJECT
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}

        {!pendingArticles.length && (
          <Text style={styles.empty}>
            There are currently no pending submissions.
          </Text>
        )}
      </ScrollView>
    );
  }

  // FULL ARTICLE VIEW

  function renderArticle() {
    if (!selected) return null;

    const isSaved = saved.includes(selected.id);

    return (
      <ScrollView contentContainerStyle={styles.page}>
        <TouchableOpacity
          onPress={() => setSelected(null)}
          style={styles.backButton}
        >
          <Text style={styles.backText}>
            ← BACK TO NEWS
          </Text>
        </TouchableOpacity>

        <Image
          source={{ uri: validImage(selected.image) }}
          style={styles.articleImage}
          resizeMode="cover"
        />

        <Text style={styles.category}>
          {clean(selected.category).toUpperCase()}
        </Text>

        <Text style={styles.articleTitle}>
          {selected.title}
        </Text>

        <Text style={styles.meta}>
          {selected.author || selected.source || "REAL FACT MEDIA"}
          {" · "}
          {selected.date}
        </Text>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => toggleSaved(selected.id)}
        >
          <Text style={styles.secondaryButtonText}>
            {isSaved
              ? "REMOVE FROM SAVED STORIES"
              : "SAVE THIS STORY"}
          </Text>
        </TouchableOpacity>

        {!!selected.summary && (
          <Text style={styles.articleSummary}>
            {selected.summary}
          </Text>
        )}

        {!!selected.content && (
          <Text style={styles.articleBody}>
            {selected.content}
          </Text>
        )}

        {!!selected.url && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => openExternal(selected.url)}
          >
            <Text style={styles.primaryButtonText}>
              READ ORIGINAL REPORT
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    );
  }
  // MAIN SCREEN CONTENT

  function renderContent() {
    if (selected) return renderArticle();

    if (section === "Home") return renderHome();
    if (section === "Latest News") return renderLatestNews();
    if (section === "Breaking News") return renderBreakingNews();
    if (section === "International News") return renderInternationalNews();
    if (section === "Explore") return renderExplore();
    if (section === "Saved") return renderSaved();
    if (section === "About") return renderAbout();
    if (section === "Advertise With Us") return renderAdvertising();
    if (section === "Admin") return renderAdmin();

    if (
      [
        "Radio",
        "Live Broadcast",
        "Podcasts",
        "Fashion Empire",
        "Documentaries",
        "Movies"
      ].includes(section)
    ) {
      return renderMediaSection(section);
    }

    if (CATEGORIES.includes(section)) {
      return renderCategory(section);
    }

    return renderHome();
  }

  // APPLICATION LAYOUT

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={COLORS.navy}
        barStyle="light-content"
      />

      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <Text style={styles.headerTitle}>REAL FACT MEDIA</Text>
          <Text style={styles.headerTagline}>
            TRUTH WITHOUT COMPROMISE
          </Text>
        </View>

        <TouchableOpacity
          style={styles.headerRefresh}
          onPress={refreshAll}
        >
          <Text style={styles.headerRefreshText}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* MAIN SECTION NAVIGATION */}

      <View style={styles.navigationContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navigationContent}
        >
          {SECTIONS.map(item => (
            <TouchableOpacity
              key={item}
              style={[
                styles.navigationItem,
                section === item && styles.navigationItemActive
              ]}
              onPress={() => navigate(item)}
            >
              <Text
                style={[
                  styles.navigationText,
                  section === item && styles.navigationTextActive
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* SELECTED PAGE */}

      <View style={styles.mainContent}>
        {renderContent()}
      </View>

      {/* BOTTOM APP TABS */}

      {!selected && (
        <View style={styles.bottomNavigation}>
          {[
            { name: "Home", symbol: "⌂" },
            { name: "Explore", symbol: "⌕" },
            { name: "Saved", symbol: "♡" },
            { name: "About", symbol: "ⓘ" }
          ].map(item => (
            <TouchableOpacity
              key={item.name}
              style={styles.bottomTab}
              onPress={() => navigate(item.name)}
            >
              <Text
                style={[
                  styles.bottomSymbol,
                  tab === item.name && styles.bottomActive
                ]}
              >
                {item.symbol}
              </Text>

              <Text
                style={[
                  styles.bottomLabel,
                  tab === item.name && styles.bottomActive
                ]}
              >
                {item.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          © 2027 REAL FACT MEDIA · TRUTH WITHOUT COMPROMISE
        </Text>
      </View>
    </SafeAreaView>
  );
}

// ==================================================
// COMPLETE APPLICATION STYLES
// ==================================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background
  },

  header: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },

  headerBrand: {
    flex: 1
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: 0.7
  },

  headerTagline: {
    color: COLORS.yellow,
    fontSize: 9,
    fontWeight: "700",
    marginTop: 3,
    letterSpacing: 1
  },

  headerRefresh: {
    width: 38,
    height: 38,
    borderRadius: 20,
    backgroundColor: "#263B5D",
    alignItems: "center",
    justifyContent: "center"
  },

  headerRefreshText: {
    color: COLORS.white,
    fontSize: 27,
    fontWeight: "700"
  },

  navigationContainer: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },

  navigationContent: {
    paddingHorizontal: 8,
    paddingVertical: 9
  },

  navigationItem: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    marginHorizontal: 3,
    borderRadius: 6,
    backgroundColor: COLORS.background
  },

  navigationItemActive: {
    backgroundColor: COLORS.red
  },

  navigationText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },

  navigationTextActive: {
    color: COLORS.white
  },

  mainContent: {
    flex: 1
  },

  page: {
    padding: 15,
    paddingBottom: 30
  },

  welcomeBanner: {
    backgroundColor: COLORS.navy,
    padding: 22,
    borderRadius: 12,
    marginBottom: 16
  },

  brandName: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: 0.8
  },

  tagline: {
    color: COLORS.yellow,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 6,
    letterSpacing: 1
  },

  welcomeText: {
    color: COLORS.white,
    fontSize: 13,
    marginTop: 12
  },

  searchBox: {
    backgroundColor: COLORS.white,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
    paddingHorizontal: 12
  },

  searchInput: {
    height: 45,
    color: COLORS.text,
    fontSize: 14
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 15,
    marginBottom: 10
  },

  sectionTitle: {
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: "900"
  },

  sectionHint: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4
  },

  viewAll: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: "900",
    marginLeft: 8
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border
  },

  featuredCard: {
    borderColor: COLORS.red,
    borderWidth: 1
  },

  cardImage: {
    width: "100%",
    height: 185,
    backgroundColor: "#DDE2E9",
    resizeMode: "cover"
  },

  featuredImage: {
    width: "100%",
    height: 220,
    backgroundColor: "#DDE2E9",
    resizeMode: "cover"
  },

  cardContent: {
    padding: 13
  },

  category: {
    color: COLORS.red,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
    marginBottom: 7
  },

  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 23
  },

  featuredTitle: {
    fontSize: 20,
    lineHeight: 28
  },

  summary: {
    color: "#515D70",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8
  },

  meta: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 10
  },

  openLink: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: "900",
    marginTop: 10
  },

  empty: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 21,
    paddingVertical: 17,
    textAlign: "center"
  },

  pageTitle: {
    color: COLORS.navy,
    fontSize: 23,
    fontWeight: "900",
    marginBottom: 10
  },

  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginVertical: 8
  },

  categoryButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 7,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginRight: 7,
    marginBottom: 8
  },

  categoryButtonText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: "700"
  },

  categoryActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy
  },

  categoryActiveText: {
    color: COLORS.white
  },

  adCard: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 17,
    marginBottom: 13
  },

  adTitle: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: "900"
  },

  adPrice: {
    color: COLORS.red,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 9
  },

  adDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8
  },

  adButton: {
    backgroundColor: COLORS.red,
    padding: 13,
    alignItems: "center",
    borderRadius: 7,
    marginTop: 14
  },

  adButtonText: {
    color: COLORS.white,
    fontWeight: "900",
    fontSize: 12
  },

  contact: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    marginVertical: 15
  },

  mediaCard: {
    backgroundColor: COLORS.white,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    marginTop: 12
  },

  mediaHeading: {
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 10
  },

  mediaDescription: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 15
  },

  primaryButton: {
    backgroundColor: COLORS.red,
    padding: 15,
    alignItems: "center",
    borderRadius: 7,
    marginTop: 12
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "900"
  },

  secondaryButton: {
    backgroundColor: COLORS.navy,
    padding: 13,
    alignItems: "center",
    borderRadius: 7,
    marginVertical: 12
  },

  secondaryButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "900"
  },

  disabledButton: {
    opacity: 0.5
  },

  loginCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    padding: 18,
    marginTop: 10
  },

  loginTitle: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 10
  },

  loginDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 15
  },

  fieldLabel: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 7
  },

  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14
  },

  statusMessage: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 15
  },

  adminHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12
  },

  logoutButton: {
    backgroundColor: COLORS.navy,
    padding: 10,
    borderRadius: 6,
    marginLeft: 8
  },

  logoutText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "900"
  },

  pendingCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 13
  },

  articlePreview: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 10
  },

  notesInput: {
    minHeight: 65,
    textAlignVertical: "top",
    marginTop: 13
  },

  reviewButtons: {
    flexDirection: "row",
    marginTop: 12
  },

  approveButton: {
    flex: 1,
    backgroundColor: COLORS.green,
    padding: 13,
    borderRadius: 6,
    alignItems: "center",
    marginRight: 6
  },

  rejectButton: {
    flex: 1,
    backgroundColor: COLORS.red,
    padding: 13,
    borderRadius: 6,
    alignItems: "center",
    marginLeft: 6
  },

  articleImage: {
    width: "100%",
    height: 245,
    borderRadius: 10,
    backgroundColor: "#DDE2E9",
    marginBottom: 17
  },

  articleTitle: {
    color: COLORS.navy,
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 33,
    marginBottom: 10
  },

  articleSummary: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 25,
    marginTop: 16
  },

  articleBody: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 26,
    marginTop: 15
  },

  backButton: {
    paddingVertical: 12
  },

  backText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: "900"
  },

  aboutValue: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 5
  },

  bottomNavigation: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8
  },

  bottomTab: {
    alignItems: "center",
    flex: 1
  },

  bottomSymbol: {
    color: COLORS.muted,
    fontSize: 23,
    fontWeight: "700"
  },

  bottomLabel: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 3,
    fontWeight: "700"
  },

  bottomActive: {
    color: COLORS.red
  },

  footer: {
    backgroundColor: COLORS.navy,
    paddingVertical: 7,
    paddingHorizontal: 5,
    alignItems: "center"
  },

  footerText: {
    color: COLORS.white,
    fontSize: 8,
    fontWeight: "700",
    textAlign: "center"
  }
});
