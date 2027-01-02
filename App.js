
import React, { useEffect, useMemo, useRef, useState } from "react";


import {

  SafeAreaView, View, Text, ScrollView, TouchableOpacity,

  TextInput, Image, StyleSheet, StatusBar, Alert, Linking,

  RefreshControl, ActivityIndicator, Animated

} from "react-native";

import { supabaseClient } from "./supabaseClient";


const API = "https://real-fact-media-api.realfactmedia.workers.dev";

const RADIO_URL = "https://eu4.fastcast4u.com/start/realfactradio";

const NIGERIA_FEED = "https://raw.githubusercontent.com/akinyemistar-cmyk/real-fact-media-website/main/online-news.json";

const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";

const EMAIL = "realfactmedianews@gmail.com";

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80";


const COLORS = {

  navy: "#101F3B", red: "#D92735", yellow: "#F5C518",

  bg: "#F4F6F9", white: "#FFFFFF", ink: "#172033",

  muted: "#687386", line: "#E7EAF0", green: "#16834A"

};


const CATEGORIES = [

  "All", "Politics", "Nigeria", "Business", "World",

  "Entertainment", "Sports", "Investigations", "Opinion"

];


const SECTIONS = [

  "Home", "Latest News", "Breaking News", "International News",

  "Politics", "Nigeria", "Business", "World", "Entertainment",

  "Sports", "Investigations", "Opinion", "Radio", "Live Broadcast",

  "Podcasts", "Fashion Empire", "Documentaries", "Movies",

  "Advertise With Us", "Admin"

];


const AD_PACKAGES = [

  {

    title: "Sponsored Articles", price: "₦35,000",

    description: "Promote your brand, product or service through professionally presented sponsored articles."

  },

  {

    title: "Business Spotlight", price: "₦25,000",

    description: "Put your business in the spotlight and introduce your products and services to our audience."

  },

  {

    title: "Video Advertising", price: "₦50,000",

    description: "Showcase your brand through engaging video advertising on Real Fact Media."

  },

  {

    title: "Radio Advertising", price: "₦30,000",

    description: "Reach listeners through advertising opportunities on Real Fact Radio."

  }

];


const clean = value => value == null ? "" : String(value).trim();

const imageUrl = value => value && /^https?:\/\//i.test(value) ? value : FALLBACK_IMAGE;

const formatDate = value => {

  if (!value) return "Latest";

  const d = new Date(value);

  return Number.isNaN(d.getTime()) ? "Latest" : d.toLocaleDateString();

};


const uniqueArticles = items => {

  const seen = new Set();

  return items.filter(item => {

    const title = clean(item.title).toLowerCase();

    if (!title || seen.has(title)) return false;

    seen.add(title);

    return true;

  });

};


// Moving ticker used only inside the large red Breaking News banner.

function BreakingTicker({ articles = [], onPressArticle, status, banner = false }) {

  const scrollX = useRef(new Animated.Value(0)).current;

  const [contentWidth, setContentWidth] = useState(0);

  const [viewportWidth, setViewportWidth] = useState(0);


  useEffect(() => {

    if (!articles.length || !contentWidth || !viewportWidth) return;


    scrollX.setValue(0);


    const animation = Animated.loop(

      Animated.timing(scrollX, {

        toValue: -contentWidth,

        duration: Math.max(18000, contentWidth * 30),

        useNativeDriver: true,

        isInteraction: false

      })

    );


    animation.start();


    return () => animation.stop();

  }, [articles.length, contentWidth, viewportWidth, scrollX]);


  if (!articles.length) {

    return (

      <View style={banner ? styles.tickerBannerViewport : styles.tickerViewport}>

        <Text style={banner ? styles.tickerBannerText : styles.tickerText}>

          {status || "Loading breaking news..."}

        </Text>

      </View>

    );

  }


  const renderHeadlines = copy => (

    <View

      style={styles.tickerContent}

      onLayout={

        copy === 1

          ? event => setContentWidth(event.nativeEvent.layout.width)

          : undefined

      }

    >

      {articles.map((article, index) => (

        <TouchableOpacity

          key={`${copy}-${article.id || index}`}

          style={styles.tickerItem}

          activeOpacity={0.8}

          onPress={() => onPressArticle(article)}

        >

          <Text

            style={banner ? styles.tickerBannerText : styles.tickerText}

            numberOfLines={1}

          >

            {article.title}

          </Text>

          <Text style={styles.tickerSeparator}> • </Text>

        </TouchableOpacity>

      ))}

    </View>

  );


  return (

    <View

      style={banner ? styles.tickerBannerViewport : styles.tickerViewport}

      onLayout={event => setViewportWidth(event.nativeEvent.layout.width)}

    >

      <Animated.View

        style={[

          styles.tickerTrack,

          { transform: [{ translateX: scrollX }] }

        ]}

      >

        {renderHeadlines(1)}

        {renderHeadlines(2)}

      </Animated.View>

    </View>

  );

}


export default function App() {

  const [tab, setTab] = useState("Home");

  const [section, setSection] = useState("Home");

  const [selected, setSelected] = useState(null);


  const [stories, setStories] = useState([]);

  const [nigeriaNews, setNigeriaNews] = useState([]);

  const [internationalNews, setInternationalNews] = useState([]);

  const [feedStatus, setFeedStatus] = useState("Loading published stories...");

  const [nigeriaStatus, setNigeriaStatus] = useState("Loading Nigerian headlines...");

  const [internationalStatus, setInternationalStatus] = useState("Loading international headlines...");

  const [refreshing, setRefreshing] = useState(false);


  const [query, setQuery] = useState("");

  const [homeQuery, setHomeQuery] = useState("");

  const [category, setCategory] = useState("All");

  const [saved, setSaved] = useState([]);


  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [adminAuthorized, setAdminAuthorized] = useState(false);

  const [adminLoading, setAdminLoading] = useState(false);

  const [adminMessage, setAdminMessage] = useState("Sign in with your administrator account.");

  const [pendingArticles, setPendingArticles] = useState([]);

  const [reviewNotes, setReviewNotes] = useState({});

  const [reviewingId, setReviewingId] = useState(null);


  // Public publishing feed: PageCMS stories and administrator-approved journalist stories.

  async function loadStories() {

    try {

      const response = await fetch(`${API}/articles`);

      const data = await response.json();


      if (!response.ok || !Array.isArray(data)) {

        throw new Error(data?.error || "Could not load published articles.");

      }


      setStories(data.map(article => ({

        id: String(article.id),

        title: clean(article.title),

        summary: clean(article.summary),

        content: clean(

          article.content || article.body || article.full_text ||

          article.article_body || article.text || article.summary

        ),

        category: clean(article.category || article.section || article.type) || "General",

        image: imageUrl(article.image_url || article.featured_image || article.image),

        url: clean(article.url || article.link || article.source_url) || null,

        date: formatDate(article.published_at || article.created_at),

        author: "REAL FACT MEDIA"

      })));


      setFeedStatus(data.length ? "Live publishing feed" : "No published stories yet.");

    } catch {

      setFeedStatus("Latest news temporarily unavailable. Pull down to refresh.");

    }

  }


  // Matches the live website's online-news.json Nigerian breaking-news feed.

  async function loadNigeriaNews() {

    try {

      const response = await fetch(`${NIGERIA_FEED}?t=${Date.now()}`);

      if (!response.ok) throw new Error("Nigerian feed unavailable.");


      const data = await response.json();

      const source = Array.isArray(data)

        ? data

        : (Array.isArray(data.articles) ? data.articles : []);


      const filtered = source.filter(article => {

        const cat = clean(article.category).toLowerCase();

        const country = clean(article.country || article.sourcecountry).toLowerCase();


        return cat.includes("nigeria") ||

          country === "nigeria" ||

          country === "ng";

      });


      const result = uniqueArticles(filtered).slice(0, 25).map((article, index) => ({

        id: String(article.id || `ng-${index}`),

        title: clean(article.title),

        summary: clean(article.summary || article.description),

        category: "Nigeria",

        image: article.image || article.image_url || null,

        url: clean(

          article.url || article.link || article.source_url || article.article_url

        ) || null,

        source: clean(article.source || article.publisher) || "News Desk",

        date: formatDate(

          article.published_at || article.publishedAt || article.created_at

        )

      }));


      setNigeriaNews(result);

      setNigeriaStatus(

        result.length

          ? `${result.length} Nigerian headlines available`

          : "No Nigerian headlines available."

      );

    } catch {

      setNigeriaStatus("Nigerian headlines temporarily unavailable. Pull down to refresh.");

    }

  }


  // Matches the live website's GDELT international headlines query.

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


      const response = await fetch(`${GDELT_URL}?${params.toString()}`);

      if (!response.ok) throw new Error("International feed unavailable.");


      const data = await response.json();

      const source = Array.isArray(data.articles) ? data.articles : [];


      const result = uniqueArticles(

        source.filter(article => /^https?:\/\//i.test(clean(article.url)))

      ).slice(0, 20).map((article, index) => ({

        id: `world-${index}`,

        title: clean(article.title),

        url: clean(article.url || article.link || article.url_mobile) || null,

        country: clean(article.sourcecountry) || "International",

        source: clean(article.sourceCommonName || article.domain) || "International News",

        image: article.socialimage || null,

        date: formatDate(article.seendate)

      }));


      setInternationalNews(result);

      setInternationalStatus(

        result.length

          ? `${result.length} international headlines available`

          : "No international headlines available."

      );

    } catch {

      setInternationalStatus("International headlines temporarily unavailable. Pull down to refresh.");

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


  // Administrator requests are authenticated by the Worker using the Supabase session token.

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


    let result;


    try {

      result = await response.json();

    } catch {

      result = {};

    }


    if (!response.ok) {

      throw new Error(result?.error || `Request failed (${response.status}).`);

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

      Alert.alert("Login required", "Enter your administrator email and password.");

      return;

    }


    setAdminLoading(true);

    setAdminMessage("Signing in...");


    try {

      const { data, error } = await supabaseClient.auth.signInWithPassword({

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

        { text: "Cancel", style: "cancel" },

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

                    review_notes: reviewNotes[String(article.id)] || null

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


              if (approved) await loadStories();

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


  function categoryMatches(storyCategory, requestedCategory) {

    const value = clean(storyCategory).toLowerCase();

    const requested = clean(requestedCategory).toLowerCase();


    if (!requested || requested === "all") return true;


    const aliases = {

      nigeria: ["nigeria", "national", "local"],

      business: ["business", "econom", "finance", "market", "industry"],

      world: ["world", "international", "global", "foreign"],

      opinion: ["opinion", "commentary", "editorial", "op-ed", "column", "viewpoint"],

      politics: ["politic", "governance", "election"],

      entertainment: ["entertainment", "celebrity", "movie", "music", "fashion"],

      sports: ["sport", "football"]

    };


    const terms = aliases[requested] || [requested];

    return terms.some(term => value.includes(term));

  }


  const filteredStories = useMemo(() => stories.filter(story => {

    const categoryMatch = categoryMatches(story.category, category);

    const searchable =

      `${story.title} ${story.summary} ${story.content} ${story.category}`.toLowerCase();


    return categoryMatch && searchable.includes(query.trim().toLowerCase());

  }), [stories, category, query]);


  const homeSearchResults = useMemo(() => {

    const allItems = [

      ...stories.map(item => ({ ...item, kind: "published" })),

      ...nigeriaNews.map(item => ({ ...item, kind: "external" })),

      ...internationalNews.map(item => ({ ...item, kind: "external" }))

    ];


    const term = homeQuery.trim().toLowerCase();


    if (!term) return [];


    return allItems.filter(item =>

      `${item.title || ""} ${item.summary || ""} ${item.content || ""} ${item.category || ""} ${item.source || ""}`

        .toLowerCase()

        .includes(term)

    ).slice(0, 20);

  }, [stories, nigeriaNews, internationalNews, homeQuery]);


  function toggleSaved(id) {

    setSaved(previous => previous.includes(id)

      ? previous.filter(value => value !== id)

      : [...previous, id]);

  }


  function navigate(destination) {

    setSelected(null);

    setSection(destination);


    if (["Home", "Explore", "Saved", "About"].includes(destination)) {

      setTab(destination);

    } else {

      setTab("Home");

    }

  }


  // Opens the original publisher's article link.

  // Avoids relying on the URL constructor, which may not be available in every RN setup.

  async function openExternal(url) {

    const articleUrl = String(url || "").trim();


    if (!/^https?:\/\/\S+/i.test(articleUrl)) {

      Alert.alert(

        "Link unavailable",

        articleUrl

          ? "This article link is not valid."

          : "The original publisher did not provide an article link."

      );

      return;

    }


    try {

      await Linking.openURL(articleUrl);

    } catch {

      Alert.alert(

        "Unable to open article",

        "Your phone could not open this publisher's link. Please try again."

      );

    }

  }


  function sendAdvertisingEmail(packageTitle) {

    const subject = encodeURIComponent(`Real Fact Media - ${packageTitle}`);

    const body = encodeURIComponent(

      `Hello Real Fact Media,\n\nI am interested in the ${packageTitle} advertising package.\n\nPlease provide more information about booking and payment.\n\nThank you.`

    );


    Linking.openURL(`mailto:${EMAIL}?subject=${subject}&body=${body}`)

      .catch(() => Alert.alert(

        "Email unavailable",

        `Contact ${EMAIL} to book this package.`

      ));

  }


  // ---------------- REUSABLE COMPONENTS ----------------


  function StoryCard({ story, featured = false }) {

    return (

      <TouchableOpacity

        style={[styles.card, featured && styles.featuredCard]}

        activeOpacity={0.88}

        onPress={() => setSelected(story)}

      >

        <Image

          source={{ uri: imageUrl(story.image) }}

          style={featured ? styles.featuredImage : styles.cardImage}

        />


        <View style={styles.cardContent}>

          <Text style={styles.category}>

            {clean(story.category).toUpperCase()}

          </Text>


          <Text style={[styles.cardTitle, featured && styles.featuredTitle]}>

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


  function ExternalCard({ article, nigeria = false }) {

    return (

      <TouchableOpacity

        style={styles.card}

        activeOpacity={0.88}

        onPress={() => openExternal(

          article.url || article.link || article.source_url

        )}

      >

        {!!article.image && (

          <Image

            source={{ uri: imageUrl(article.image) }}

            style={styles.cardImage}

          />

        )}


        <View style={styles.cardContent}>

          <Text style={styles.category}>

            {nigeria ? "NIGERIA" : clean(article.country).toUpperCase()}

          </Text>


          <Text style={styles.cardTitle}>{article.title}</Text>


          {!!article.summary && (

            <Text style={styles.summary}>{article.summary}</Text>

          )}


          <Text style={styles.meta}>

            {article.source || "News Desk"} · {article.date}

          </Text>


          {!!article.url && (

            <Text style={styles.openLink}>OPEN FULL ARTICLE →</Text>

          )}

        </View>

      </TouchableOpacity>

    );

  }


  function SectionHeader({ title, hint, onPress }) {

    return (

      <View style={styles.sectionHeader}>

        <View style={{ flex: 1 }}>

          <Text style={styles.sectionTitle}>{title}</Text>

          {!!hint && <Text style={styles.sectionHint}>{hint}</Text>}

        </View>


        {!!onPress && (

          <TouchableOpacity onPress={onPress}>

            <Text style={styles.viewAll}>VIEW ALL →</Text>

          </TouchableOpacity>

        )}

      </View>

    );

  }


  // Static headline row used in Breaking News and International News lists.

  function HeadlineRow({ article }) {

    return (

      <TouchableOpacity

        style={styles.headlineRow}

        activeOpacity={0.8}

        onPress={() => openExternal(article.url)}

      >

        <View style={styles.headlineDot} />


        <View style={{ flex: 1 }}>

          <Text style={styles.headlineText}>{article.title}</Text>

          <Text style={styles.headlineMeta}>

            {article.source || "News Desk"} · {article.date || "Latest"}

          </Text>

        </View>


        <Text style={styles.headlineArrow}>›</Text>

      </TouchableOpacity>

    );

  }


  function renderHome() {

    return (

      <ScrollView

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl refreshing={refreshing} onRefresh={refreshAll} />

        }

      >

        <View style={styles.homeSearch}>

          <TextInput

            value={homeQuery}

            onChangeText={setHomeQuery}

            placeholder="Search Real Fact Media news..."

            placeholderTextColor={COLORS.muted}

            style={styles.searchInput}

            returnKeyType="search"

          />


          {homeQuery.length > 0 && (

            <TouchableOpacity onPress={() => setHomeQuery("")}>

              <Text style={styles.clearSearch}>CLEAR</Text>

            </TouchableOpacity>

          )}

        </View>


        {homeQuery.trim().length > 0 ? (

          <View style={styles.content}>

            <SectionHeader

              title="Search Results"

              hint={`${homeSearchResults.length} result(s)`}

            />


            {homeSearchResults.map((item, index) =>

              item.kind === "published" ? (

                <StoryCard key={item.id || index} story={item} />

              ) : (

                <ExternalCard

                  key={item.id || index}

                  article={item}

                  nigeria={item.category === "Nigeria"}

                />

              )

            )}


            {!homeSearchResults.length && (

              <Text style={styles.empty}>No matching stories found.</Text>

            )}

          </View>

        ) : (

          <View style={styles.content}>

            {/* The large red banner is the only moving Breaking News ticker. */}

            <View style={styles.breakingBanner}>

              <Text style={styles.breakingLabel}>BREAKING NEWS</Text>


              <BreakingTicker

                articles={nigeriaNews.slice(0, 8)}

                onPressArticle={article => openExternal(article.url)}

                status={nigeriaStatus}

                banner

              />


              <TouchableOpacity

                onPress={() => navigate("Breaking News")}

                activeOpacity={0.8}

              >

                <Text style={styles.breakingTap}>VIEW HEADLINES →</Text>

              </TouchableOpacity>

            </View>


            <SectionHeader

              title="Latest News Headlines"

              hint={feedStatus}

              onPress={() => navigate("Latest News")}

            />


            {stories.slice(0, 5).map(story => (

              <StoryCard key={story.id} story={story} />

            ))}


            {!stories.length && (

              <Text style={styles.empty}>{feedStatus}</Text>

            )}


            <SectionHeader

              title="Breaking News"

              hint={nigeriaStatus}

              onPress={() => navigate("Breaking News")}

            />


            {/* Static headline list: no animation in this section. */}

            {nigeriaNews.slice(0, 8).map(article => (

              <HeadlineRow key={article.id} article={article} />

            ))}


            {!nigeriaNews.length && (

              <Text style={styles.empty}>{nigeriaStatus}</Text>

            )}


            <SectionHeader

              title="International News"

              hint={internationalStatus}

              onPress={() => navigate("International News")}

            />


            {internationalNews.slice(0, 5).map(article => (

              <HeadlineRow key={article.id} article={article} />

            ))}


            {!internationalNews.length && (

              <Text style={styles.empty}>{internationalStatus}</Text>

            )}

          </View>

        )}

      </ScrollView>

    );

  }


  function renderLatest() {

    return (

      <ScrollView

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl refreshing={refreshing} onRefresh={refreshAll} />

        }

      >

        <View style={styles.content}>

          <SectionHeader title="Latest News" hint={feedStatus} />


          {stories.map(story => (

            <StoryCard key={story.id} story={story} />

          ))}


          {!stories.length && (

            <Text style={styles.empty}>{feedStatus}</Text>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderBreaking() {

    return (

      <ScrollView

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl refreshing={refreshing} onRefresh={refreshAll} />

        }

      >

        <View style={styles.content}>

          <SectionHeader

            title="Breaking News"

            hint={nigeriaStatus}

          />


          {/* Static headline list. Each headline opens its original article. */}

          {nigeriaNews.map(article => (

            <HeadlineRow key={article.id} article={article} />

          ))}


          {!nigeriaNews.length && (

            <Text style={styles.empty}>{nigeriaStatus}</Text>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderInternational() {

    return (

      <ScrollView

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl refreshing={refreshing} onRefresh={refreshAll} />

        }

      >

        <View style={styles.content}>

          <SectionHeader

            title="International News"

            hint={internationalStatus}

          />


          {internationalNews.map(article => (

            <ExternalCard key={article.id} article={article} />

          ))}


          {!internationalNews.length && (

            <Text style={styles.empty}>{internationalStatus}</Text>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderCategory(name) {

    const items = name === "Nigeria"

      ? [

          ...stories.filter(story => categoryMatches(story.category, "Nigeria")),

          ...nigeriaNews

        ]

      : name === "World"

        ? [

            ...stories.filter(story => categoryMatches(story.category, "World")),

            ...internationalNews

          ]

        : stories.filter(story => categoryMatches(story.category, name));


    return (

      <ScrollView

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl refreshing={refreshing} onRefresh={refreshAll} />

        }

      >

        <View style={styles.content}>

          <SectionHeader

            title={

              name === "World"

                ? "World News"

                : name === "Nigeria"

                  ? "Nigeria News"

                  : name

            }

          />


          {items.map((item, index) =>

            item.url && !item.content ? (

              <ExternalCard

                key={item.id || index}

                article={item}

                nigeria={name === "Nigeria"}

              />

            ) : (

              <StoryCard key={item.id || index} story={item} />

            )

          )}


          {!items.length && (

            <Text style={styles.empty}>

              No {name.toLowerCase()} news articles yet.

            </Text>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderExplore() {

    return (

      <ScrollView

        showsVerticalScrollIndicator={false}

        refreshControl={

          <RefreshControl refreshing={refreshing} onRefresh={refreshAll} />

        }

      >

        <View style={styles.content}>

          <Text style={styles.pageTitle}>Explore News</Text>


          <TextInput

            value={query}

            onChangeText={setQuery}

            placeholder="Search headlines, topics and stories..."

            placeholderTextColor={COLORS.muted}

            style={styles.searchInput}

          />


          <ScrollView

            horizontal

            showsHorizontalScrollIndicator={false}

            style={styles.categoryScroll}

          >

            {CATEGORIES.map(item => (

              <TouchableOpacity

                key={item}

                onPress={() => setCategory(item)}

                style={[

                  styles.categoryChip,

                  category === item && styles.categoryChipActive

                ]}

              >

                <Text

                  style={[

                    styles.categoryChipText,

                    category === item && styles.categoryChipTextActive

                  ]}

                >

                  {item}

                </Text>

              </TouchableOpacity>

            ))}

          </ScrollView>


          {filteredStories.map(story => (

            <StoryCard key={story.id} story={story} />

          ))}


          {!filteredStories.length && (

            <Text style={styles.empty}>No matching articles found.</Text>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderSaved() {

    const items = stories.filter(story => saved.includes(story.id));


    return (

      <ScrollView showsVerticalScrollIndicator={false}>

        <View style={styles.content}>

          <Text style={styles.pageTitle}>Saved Stories</Text>


          {items.map(story => (

            <StoryCard key={story.id} story={story} />

          ))}


          {!items.length && (

            <Text style={styles.empty}>

              You have not saved any stories yet.

            </Text>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderAbout() {

    return (

      <ScrollView showsVerticalScrollIndicator={false}>

        <View style={styles.content}>

          <Text style={styles.pageTitle}>About Real Fact Media</Text>


          <Text style={styles.aboutText}>

            Real Fact Media is an independent news and media platform committed to

            accurate reporting, public interest journalism and truth without compromise.

          </Text>


          <Text style={styles.aboutHeading}>Our Mission</Text>


          <Text style={styles.aboutText}>

            To inform, educate and empower the public through credible journalism

            covering Nigeria and the world.

          </Text>


          <Text style={styles.aboutHeading}>Contact</Text>

          <Text style={styles.aboutText}>Email: {EMAIL}</Text>

          <Text style={styles.aboutText}>

            Headquarters: Akure, Ondo State, Nigeria

          </Text>


          <Text style={styles.aboutTagline}>TRUTH WITHOUT COMPROMISE</Text>

        </View>

      </ScrollView>

    );

  }


  function renderArticle() {

    if (!selected) return null;


    return (

      <ScrollView showsVerticalScrollIndicator={false}>

        <View style={styles.content}>

          <TouchableOpacity

            onPress={() => setSelected(null)}

            style={styles.backButton}

          >

            <Text style={styles.backText}>← BACK</Text>

          </TouchableOpacity>


          <Image

            source={{ uri: imageUrl(selected.image) }}

            style={styles.articleImage}

          />


          <Text style={styles.category}>

            {clean(selected.category || "NEWS").toUpperCase()}

          </Text>


          <Text style={styles.articleTitle}>{selected.title}</Text>


          <Text style={styles.meta}>

            {selected.author || selected.source || "REAL FACT MEDIA"} · {selected.date || "Latest"}

          </Text>


          {!!selected.summary && (

            <Text style={styles.articleSummary}>{selected.summary}</Text>

          )}


          <Text style={styles.articleBody}>

            {selected.content ||

              selected.summary ||

              "The full article is not available in this feed. Please open the original publisher's report."}

          </Text>


          {!!selected.url && (

            <TouchableOpacity

              style={styles.primaryButton}

              onPress={() => openExternal(selected.url)}

            >

              <Text style={styles.primaryButtonText}>

                READ ORIGINAL REPORT →

              </Text>

            </TouchableOpacity>

          )}


          <TouchableOpacity

            style={styles.saveButton}

            onPress={() => toggleSaved(selected.id)}

          >

            <Text style={styles.saveButtonText}>

              {saved.includes(selected.id)

                ? "REMOVE FROM SAVED"

                : "SAVE THIS STORY"}

            </Text>

          </TouchableOpacity>

        </View>

      </ScrollView>

    );

  }


  function renderAdmin() {

    return (

      <ScrollView

        keyboardShouldPersistTaps="handled"

        showsVerticalScrollIndicator={false}

      >

        <View style={styles.content}>

          <Text style={styles.pageTitle}>Newsroom Administration</Text>


          {!adminAuthorized ? (

            <View style={styles.adminPanel}>

              <Text style={styles.adminHeading}>Administrator Login</Text>


              <TextInput

                value={email}

                onChangeText={setEmail}

                placeholder="Administrator email"

                autoCapitalize="none"

                keyboardType="email-address"

                style={styles.searchInput}

              />


              <TextInput

                value={password}

                onChangeText={setPassword}

                placeholder="Password"

                secureTextEntry

                style={styles.searchInput}

              />


              <TouchableOpacity

                style={styles.primaryButton}

                onPress={adminLogin}

                disabled={adminLoading}

              >

                {adminLoading ? (

                  <ActivityIndicator color={COLORS.white} />

                ) : (

                  <Text style={styles.primaryButtonText}>SIGN IN</Text>

                )}

              </TouchableOpacity>


              <Text style={styles.statusText}>{adminMessage}</Text>

            </View>

          ) : (

            <>

              <View style={styles.adminTop}>

                <Text style={styles.adminHeading}>

                  Pending Submissions ({pendingArticles.length})

                </Text>


                <TouchableOpacity onPress={adminLogout}>

                  <Text style={styles.logoutText}>SIGN OUT</Text>

                </TouchableOpacity>

              </View>


              {pendingArticles.map(article => (

                <View

                  key={String(article.id)}

                  style={styles.pendingCard}

                >

                  <Text style={styles.category}>

                    {clean(article.category).toUpperCase()}

                  </Text>


                  <Text style={styles.cardTitle}>{article.title}</Text>


                  {!!article.summary && (

                    <Text style={styles.summary}>{article.summary}</Text>

                  )}


                  <Text style={styles.meta}>

                    Submitted by: {article.author_name || article.author_email || "Journalist"}

                  </Text>


                  <TextInput

                    value={reviewNotes[String(article.id)] || ""}

                    onChangeText={value => setReviewNotes(previous => ({

                      ...previous,

                      [String(article.id)]: value

                    }))}

                    placeholder="Optional review note"

                    style={styles.searchInput}

                  />


                  <View style={styles.actionRow}>

                    <TouchableOpacity

                      style={[styles.primaryButton, { flex: 1 }]}

                      disabled={reviewingId === String(article.id)}

                      onPress={() => reviewArticle(article, "approve")}

                    >

                      <Text style={styles.primaryButtonText}>APPROVE</Text>

                    </TouchableOpacity>


                    <TouchableOpacity

                      style={[styles.rejectButton, { flex: 1 }]}

                      disabled={reviewingId === String(article.id)}

                      onPress={() => reviewArticle(article, "reject")}

                    >

                      <Text style={styles.rejectButtonText}>REJECT</Text>

                    </TouchableOpacity>

                  </View>

                </View>

              ))}


              {!pendingArticles.length && (

                <Text style={styles.empty}>No pending submissions.</Text>

              )}


              <TouchableOpacity

                style={styles.refreshButton}

                onPress={loadPendingArticles}

              >

                <Text style={styles.refreshText}>REFRESH SUBMISSIONS</Text>

              </TouchableOpacity>

            </>

          )}

        </View>

      </ScrollView>

    );

  }


  function renderRadio() {

    return (

      <View style={styles.content}>

        <Text style={styles.pageTitle}>Real Fact Radio</Text>

        <Text style={styles.aboutText}>Listen to Real Fact Radio live.</Text>


        <TouchableOpacity

          style={styles.primaryButton}

          onPress={() => openExternal(RADIO_URL)}

        >

          <Text style={styles.primaryButtonText}>LISTEN LIVE ▶</Text>

        </TouchableOpacity>

      </View>

    );

  }


  function renderAdvertising() {

    return (

      <ScrollView>

        <View style={styles.content}>

          <Text style={styles.pageTitle}>Advertise With Us</Text>

          <Text style={styles.aboutText}>

            Grow your brand with Real Fact Media.

          </Text>


          {AD_PACKAGES.map(item => (

            <View key={item.title} style={styles.pendingCard}>

              <Text style={styles.cardTitle}>{item.title}</Text>

              <Text style={styles.price}>{item.price}</Text>

              <Text style={styles.summary}>{item.description}</Text>


              <TouchableOpacity

                style={styles.primaryButton}

                onPress={() => sendAdvertisingEmail(item.title)}

              >

                <Text style={styles.primaryButtonText}>ENQUIRE NOW</Text>

              </TouchableOpacity>

            </View>

          ))}

        </View>

      </ScrollView>

    );

  }


  function renderOtherSection(name) {

    return (

      <View style={styles.content}>

        <Text style={styles.pageTitle}>{name}</Text>


        <Text style={styles.empty}>

          {name} content will appear here when it is published.

        </Text>


        {name === "Live Broadcast" && (

          <TouchableOpacity

            style={styles.primaryButton}

            onPress={() => openExternal(RADIO_URL)}

          >

            <Text style={styles.primaryButtonText}>OPEN LIVE RADIO</Text>

          </TouchableOpacity>

        )}

      </View>

    );

  }


  function renderCurrentSection() {

    if (selected) return renderArticle();

    if (section === "Home") return renderHome();

    if (section === "Latest News") return renderLatest();

    if (section === "Breaking News") return renderBreaking();

    if (section === "International News") return renderInternational();


    if (

      section === "Nigeria" ||

      section === "World" ||

      section === "Business" ||

      section === "Politics" ||

      section === "Entertainment" ||

      section === "Sports" ||

      section === "Investigations" ||

      section === "Opinion"

    ) {

      return renderCategory(section);

    }


    if (section === "Admin") return renderAdmin();

    if (section === "Radio") return renderRadio();

    if (section === "Advertise With Us") return renderAdvertising();

    if (section === "Explore") return renderExplore();

    if (section === "Saved") return renderSaved();

    if (section === "About") return renderAbout();


    return renderOtherSection(section);

  }


  const mainTabs = ["Home", "Explore", "Saved", "About"];


  return (

    <SafeAreaView style={styles.safe}>

      <StatusBar

        backgroundColor={COLORS.navy}

        barStyle="light-content"

      />


      <View style={styles.header}>

        <View>

          <Text style={styles.brand}>REAL FACT MEDIA</Text>

          <Text style={styles.tagline}>TRUTH WITHOUT COMPROMISE</Text>

        </View>


        <TouchableOpacity

          onPress={() => navigate("Admin")}

          style={styles.adminIcon}

        >

          <Text style={styles.adminIconText}>ADMIN</Text>

        </TouchableOpacity>

      </View>


      <ScrollView

        horizontal

        showsHorizontalScrollIndicator={false}

        style={styles.navigation}

        contentContainerStyle={styles.navigationContent}

      >

        {SECTIONS.map(item => (

          <TouchableOpacity

            key={item}

            onPress={() => navigate(item)}

            style={[

              styles.navItem,

              section === item && styles.navItemActive

            ]}

          >

            <Text

              style={[

                styles.navText,

                section === item && styles.navTextActive

              ]}

            >

              {item}

            </Text>

          </TouchableOpacity>

        ))}

      </ScrollView>


      <View style={styles.main}>

        {renderCurrentSection()}

      </View>


      <View style={styles.bottomTabs}>

        {mainTabs.map(item => (

          <TouchableOpacity

            key={item}

            style={styles.bottomTab}

            onPress={() => navigate(item)}

          >

            <Text

              style={[

                styles.bottomTabText,

                tab === item && styles.bottomTabTextActive

              ]}

            >

              {item}

            </Text>

          </TouchableOpacity>

        ))}

      </View>

    </SafeAreaView>

  );

}


const styles = StyleSheet.create({

  safe: { flex: 1, backgroundColor: COLORS.bg },


  header: {

    backgroundColor: COLORS.navy,

    paddingHorizontal: 16,

    paddingVertical: 13,

    flexDirection: "row",

    justifyContent: "space-between",

    alignItems: "center"

  },


  brand: {

    color: COLORS.white,

    fontSize: 19,

    fontWeight: "900",

    letterSpacing: 0.5

  },


  tagline: {

    color: COLORS.yellow,

    fontSize: 9,

    fontWeight: "700",

    marginTop: 3

  },


  adminIcon: {

    borderWidth: 1,

    borderColor: COLORS.yellow,

    borderRadius: 5,

    padding: 8

  },


  adminIconText: {

    color: COLORS.yellow,

    fontSize: 10,

    fontWeight: "800"

  },


  navigation: {

    maxHeight: 45,

    backgroundColor: COLORS.white

  },


  navigationContent: {

    alignItems: "center",

    paddingHorizontal: 8

  },


  navItem: {

    paddingHorizontal: 12,

    paddingVertical: 12,

    borderBottomWidth: 2,

    borderBottomColor: "transparent"

  },


  navItemActive: {

    borderBottomColor: COLORS.red

  },


  navText: {

    color: COLORS.ink,

    fontSize: 12,

    fontWeight: "600"

  },


  navTextActive: {

    color: COLORS.red,

    fontWeight: "900"

  },


  main: { flex: 1 },


  content: {

    padding: 14,

    paddingBottom: 28

  },


  homeSearch: {

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: COLORS.white,

    margin: 12,

    borderRadius: 9,

    paddingHorizontal: 10

  },


  searchInput: {

    backgroundColor: COLORS.white,

    borderWidth: 1,

    borderColor: COLORS.line,

    borderRadius: 8,

    paddingHorizontal: 12,

    paddingVertical: 11,

    color: COLORS.ink,

    fontSize: 14,

    marginBottom: 10

  },


  clearSearch: {

    color: COLORS.red,

    fontSize: 10,

    fontWeight: "800",

    padding: 8

  },


  breakingBanner: {

    backgroundColor: COLORS.red,

    padding: 16,

    borderRadius: 9,

    marginBottom: 18

  },


  breakingLabel: {

    color: COLORS.yellow,

    fontSize: 11,

    fontWeight: "900",

    marginBottom: 7

  },


  breakingTap: {

    color: COLORS.white,

    fontSize: 10,

    fontWeight: "900",

    marginTop: 10

  },


  sectionHeader: {

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    marginTop: 15,

    marginBottom: 10

  },


  sectionTitle: {

    color: COLORS.navy,

    fontSize: 18,

    fontWeight: "900"

  },


  sectionHint: {

    color: COLORS.muted,

    fontSize: 11,

    marginTop: 3

  },


  viewAll: {

    color: COLORS.red,

    fontSize: 10,

    fontWeight: "900"

  },


  card: {

    backgroundColor: COLORS.white,

    borderRadius: 9,

    overflow: "hidden",

    marginBottom: 13,

    borderWidth: 1,

    borderColor: COLORS.line

  },


  featuredCard: { marginBottom: 18 },


  cardImage: {

    width: "100%",

    height: 175,

    backgroundColor: COLORS.line

  },


  featuredImage: {

    width: "100%",

    height: 220,

    backgroundColor: COLORS.line

  },


  cardContent: { padding: 12 },


  category: {

    color: COLORS.red,

    fontSize: 10,

    fontWeight: "900",

    marginBottom: 6

  },


  cardTitle: {

    color: COLORS.ink,

    fontSize: 16,

    fontWeight: "800",

    lineHeight: 22

  },


  featuredTitle: {

    fontSize: 20,

    lineHeight: 27

  },


  summary: {

    color: COLORS.muted,

    fontSize: 13,

    lineHeight: 20,

    marginTop: 7

  },


  meta: {

    color: COLORS.muted,

    fontSize: 10,

    marginTop: 9

  },


  openLink: {

    color: COLORS.red,

    fontWeight: "900",

    fontSize: 10,

    marginTop: 10

  },


  headlineRow: {

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: COLORS.white,

    padding: 13,

    borderRadius: 7,

    marginBottom: 7,

    borderWidth: 1,

    borderColor: COLORS.line

  },


  headlineDot: {

    width: 7,

    height: 7,

    borderRadius: 4,

    backgroundColor: COLORS.red,

    marginRight: 10

  },


  headlineText: {

    color: COLORS.ink,

    fontSize: 13,

    fontWeight: "700",

    lineHeight: 19

  },


  headlineMeta: {

    color: COLORS.muted,

    fontSize: 10,

    marginTop: 5

  },


  headlineArrow: {

    color: COLORS.red,

    fontSize: 23,

    marginLeft: 8

  },


  empty: {

    color: COLORS.muted,

    fontSize: 13,

    textAlign: "center",

    padding: 25,

    lineHeight: 20

  },


  pageTitle: {

    color: COLORS.navy,

    fontSize: 23,

    fontWeight: "900",

    marginBottom: 15

  },


  categoryScroll: {

    marginBottom: 12,

    maxHeight: 44

  },


  categoryChip: {

    borderWidth: 1,

    borderColor: COLORS.line,

    borderRadius: 20,

    paddingHorizontal: 14,

    paddingVertical: 9,

    marginRight: 7,

    backgroundColor: COLORS.white

  },


  categoryChipActive: {

    backgroundColor: COLORS.navy,

    borderColor: COLORS.navy

  },


  categoryChipText: {

    color: COLORS.ink,

    fontSize: 11,

    fontWeight: "700"

  },


  categoryChipTextActive: {

    color: COLORS.white

  },


  articleImage: {

    width: "100%",

    height: 230,

    borderRadius: 9,

    marginBottom: 15

  },


  articleTitle: {

    color: COLORS.navy,

    fontSize: 23,

    fontWeight: "900",

    lineHeight: 31,

    marginBottom: 8

  },


  articleSummary: {

    color: COLORS.ink,

    fontSize: 15,

    fontWeight: "700",

    lineHeight: 23,

    marginTop: 15

  },


  articleBody: {

    color: COLORS.ink,

    fontSize: 15,

    lineHeight: 25,

    marginTop: 15

  },


  backButton: { marginBottom: 14 },


  backText: {

    color: COLORS.red,

    fontWeight: "900",

    fontSize: 12

  },


  primaryButton: {

    backgroundColor: COLORS.red,

    padding: 13,

    borderRadius: 7,

    alignItems: "center",

    marginTop: 12

  },


  primaryButtonText: {

    color: COLORS.white,

    fontSize: 12,

    fontWeight: "900"

  },


  saveButton: {

    backgroundColor: COLORS.navy,

    padding: 13,

    borderRadius: 7,

    alignItems: "center",

    marginTop: 10

  },


  saveButtonText: {

    color: COLORS.white,

    fontWeight: "900",

    fontSize: 11

  },


  aboutText: {

    color: COLORS.ink,

    fontSize: 14,

    lineHeight: 23,

    marginBottom: 12

  },


  aboutHeading: {

    color: COLORS.navy,

    fontSize: 17,

    fontWeight: "900",

    marginTop: 15,

    marginBottom: 7

  },


  aboutTagline: {

    color: COLORS.red,

    fontSize: 13,

    fontWeight: "900",

    marginTop: 20

  },


  adminPanel: {

    backgroundColor: COLORS.white,

    borderRadius: 9,

    padding: 14

  },


  adminHeading: {

    color: COLORS.navy,

    fontSize: 17,

    fontWeight: "900",

    marginBottom: 13

  },


  statusText: {

    color: COLORS.muted,

    fontSize: 12,

    marginTop: 12,

    lineHeight: 18

  },


  adminTop: {

    flexDirection: "row",

    justifyContent: "space-between",

    alignItems: "center"

  },


  logoutText: {

    color: COLORS.red,

    fontSize: 11,

    fontWeight: "900"

  },


  pendingCard: {

    backgroundColor: COLORS.white,

    borderRadius: 9,

    padding: 13,

    marginBottom: 12,

    borderWidth: 1,

    borderColor: COLORS.line

  },


  actionRow: {

    flexDirection: "row",

    gap: 9,

    alignItems: "center"

  },


  rejectButton: {

    backgroundColor: COLORS.navy,

    padding: 13,

    borderRadius: 7,

    alignItems: "center",

    marginTop: 12

  },


  rejectButtonText: {

    color: COLORS.white,

    fontSize: 12,

    fontWeight: "900"

  },


  refreshButton: {

    padding: 13,

    alignItems: "center",

    marginTop: 10

  },


  refreshText: {

    color: COLORS.red,

    fontSize: 11,

    fontWeight: "900"

  },


  price: {

    color: COLORS.red,

    fontSize: 19,

    fontWeight: "900",

    marginTop: 7

  },


  bottomTabs: {

    flexDirection: "row",

    backgroundColor: COLORS.white,

    borderTopWidth: 1,

    borderTopColor: COLORS.line,

    paddingVertical: 10

  },


  bottomTab: {

    flex: 1,

    alignItems: "center",

    paddingVertical: 5

  },


  bottomTabText: {

    color: COLORS.muted,

    fontSize: 11,

    fontWeight: "700"

  },


  bottomTabTextActive: {

    color: COLORS.red,

    fontWeight: "900"

  },


  // Ticker styling for the large red banner.

  tickerBannerViewport: {

    height: 30,

    overflow: "hidden",

    justifyContent: "center"

  },


  tickerBannerText: {

    color: COLORS.white,

    fontSize: 14,

    fontWeight: "800"

  },


  tickerTrack: {

    flexDirection: "row",

    alignItems: "center"

  },


  tickerContent: {

    flexDirection: "row",

    alignItems: "center"

  },


  tickerItem: {

    flexDirection: "row",

    alignItems: "center",

    paddingRight: 12

  },


  tickerSeparator: {

    color: COLORS.yellow,

    fontSize: 16,

    fontWeight: "bold"

  },


  // Kept as a fallback style for the ticker component.

  tickerViewport: {

    backgroundColor: COLORS.navy,

    height: 48,

    overflow: "hidden",

    justifyContent: "center",

    borderRadius: 6,

    marginBottom: 12

  },


  tickerText: {

    color: COLORS.white,

    fontSize: 13,

    fontWeight: "700"

  }

});


