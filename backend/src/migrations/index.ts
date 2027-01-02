import * as migration_20261218_222827_initial from './20261218_222827_initial';
import * as migration_20261219_004344_add_author_profile_fields from './20261219_004344_add_author_profile_fields';
import * as migration_20261219_004842_add_article_video_fields from './20261219_004842_add_article_video_fields';
import * as migration_20261219_095000_set_flat_card_default from './20261219_095000_set_flat_card_default';
import * as migration_20261219_103156_add_video_uploads from './20261219_103156_add_video_uploads';
import * as migration_20261219_110021_add_article_seo_keywords from './20261219_110021_add_article_seo_keywords';
import * as migration_20261219_120124_add_homepage_section_designs from './20261219_120124_add_homepage_section_designs';
import * as migration_20261219_134729_add_homepage_top_layout from './20261219_134729_add_homepage_top_layout';
import * as migration_20261219_142213_add_quick_news_globals from './20261219_142213_add_quick_news_globals';
import * as migration_20261219_173441_merge_ticker_into_breaking_news from './20261219_173441_merge_ticker_into_breaking_news';
import * as migration_20261220_182044_add_section_subcategories_and_custom_colors from './20261220_182044_add_section_subcategories_and_custom_colors';
import * as migration_20261220_190741_add_breaking_news_expiry from './20261220_190741_add_breaking_news_expiry';
import * as migration_20261220_194827_remove_homepage_manual_top_stories from './20261220_194827_remove_homepage_manual_top_stories';
import * as migration_20261222_124445_add_header_categories_and_nav_order from './20261222_124445_add_header_categories_and_nav_order';
import * as migration_20261223_104500_add_site_favicon from './20261223_104500_add_site_favicon';
import * as migration_20261223_120311_add_automatic_homepage_sections from './20261223_120311_add_automatic_homepage_sections';
import * as migration_20261223_121600_add_homepage_ticker_sources from './20261223_121600_add_homepage_ticker_sources';
import * as migration_20261223_133519_add_header_logo_display from './20261223_133519_add_header_logo_display';
import * as migration_20261225_145417_add_ticker_box_settings from './20261225_145417_add_ticker_box_settings';
import * as migration_20261225_151253_add_automatic_footer from './20261225_151253_add_automatic_footer';
import * as migration_20261226_143247_add_webhooks from './20261226_143247_add_webhooks';
import * as migration_20261227_205924_add_trending_mode from './20261227_205924_add_trending_mode';
import * as migration_20261227_232158_add_top_bar_switch from './20261227_232158_add_top_bar_switch';
import * as migration_20261228_134148_add_breaking_news_media from './20261228_134148_add_breaking_news_media';
import * as migration_20261229_130914_add_ads from './20261229_130914_add_ads';
import * as migration_20261230_100147_add_authors_can_publish from './20261230_100147_add_authors_can_publish';
import * as migration_20261231_113448_add_news_brief from './20261231_113448_add_news_brief';
import * as migration_20261231_231427_add_stories from './20261231_231427_add_stories';
import * as migration_20261231_234349_home_top_three_columns from './20261231_234349_home_top_three_columns';
import * as migration_20270102_102151_homepage_section_visible from './20270102_102151_homepage_section_visible';
import * as migration_20270102_110318_homepage_open_story_designs from './20270102_110318_homepage_open_story_designs';
import * as migration_20270102_112214_homepage_section_title from './20270102_112214_homepage_section_title';

export const migrations = [
  {
    up: migration_20261218_222827_initial.up,
    down: migration_20261218_222827_initial.down,
    name: '20261218_222827_initial',
  },
  {
    up: migration_20261219_004344_add_author_profile_fields.up,
    down: migration_20261219_004344_add_author_profile_fields.down,
    name: '20261219_004344_add_author_profile_fields',
  },
  {
    up: migration_20261219_004842_add_article_video_fields.up,
    down: migration_20261219_004842_add_article_video_fields.down,
    name: '20261219_004842_add_article_video_fields',
  },
  {
    up: migration_20261219_095000_set_flat_card_default.up,
    down: migration_20261219_095000_set_flat_card_default.down,
    name: '20261219_095000_set_flat_card_default',
  },
  {
    up: migration_20261219_103156_add_video_uploads.up,
    down: migration_20261219_103156_add_video_uploads.down,
    name: '20261219_103156_add_video_uploads',
  },
  {
    up: migration_20261219_110021_add_article_seo_keywords.up,
    down: migration_20261219_110021_add_article_seo_keywords.down,
    name: '20261219_110021_add_article_seo_keywords',
  },
  {
    up: migration_20261219_120124_add_homepage_section_designs.up,
    down: migration_20261219_120124_add_homepage_section_designs.down,
    name: '20261219_120124_add_homepage_section_designs',
  },
  {
    up: migration_20261219_134729_add_homepage_top_layout.up,
    down: migration_20261219_134729_add_homepage_top_layout.down,
    name: '20261219_134729_add_homepage_top_layout',
  },
  {
    up: migration_20261219_142213_add_quick_news_globals.up,
    down: migration_20261219_142213_add_quick_news_globals.down,
    name: '20261219_142213_add_quick_news_globals',
  },
  {
    up: migration_20261219_173441_merge_ticker_into_breaking_news.up,
    down: migration_20261219_173441_merge_ticker_into_breaking_news.down,
    name: '20261219_173441_merge_ticker_into_breaking_news',
  },
  {
    up: migration_20261220_182044_add_section_subcategories_and_custom_colors.up,
    down: migration_20261220_182044_add_section_subcategories_and_custom_colors.down,
    name: '20261220_182044_add_section_subcategories_and_custom_colors',
  },
  {
    up: migration_20261220_190741_add_breaking_news_expiry.up,
    down: migration_20261220_190741_add_breaking_news_expiry.down,
    name: '20261220_190741_add_breaking_news_expiry',
  },
  {
    up: migration_20261220_194827_remove_homepage_manual_top_stories.up,
    down: migration_20261220_194827_remove_homepage_manual_top_stories.down,
    name: '20261220_194827_remove_homepage_manual_top_stories',
  },
  {
    up: migration_20261222_124445_add_header_categories_and_nav_order.up,
    down: migration_20261222_124445_add_header_categories_and_nav_order.down,
    name: '20261222_124445_add_header_categories_and_nav_order',
  },
  {
    up: migration_20261223_104500_add_site_favicon.up,
    down: migration_20261223_104500_add_site_favicon.down,
    name: '20261223_104500_add_site_favicon',
  },
  {
    up: migration_20261223_120311_add_automatic_homepage_sections.up,
    down: migration_20261223_120311_add_automatic_homepage_sections.down,
    name: '20261223_120311_add_automatic_homepage_sections',
  },
  {
    up: migration_20261223_121600_add_homepage_ticker_sources.up,
    down: migration_20261223_121600_add_homepage_ticker_sources.down,
    name: '20261223_121600_add_homepage_ticker_sources',
  },
  {
    up: migration_20261223_133519_add_header_logo_display.up,
    down: migration_20261223_133519_add_header_logo_display.down,
    name: '20261223_133519_add_header_logo_display',
  },
  {
    up: migration_20261225_145417_add_ticker_box_settings.up,
    down: migration_20261225_145417_add_ticker_box_settings.down,
    name: '20261225_145417_add_ticker_box_settings',
  },
  {
    up: migration_20261225_151253_add_automatic_footer.up,
    down: migration_20261225_151253_add_automatic_footer.down,
    name: '20261225_151253_add_automatic_footer',
  },
  {
    up: migration_20261226_143247_add_webhooks.up,
    down: migration_20261226_143247_add_webhooks.down,
    name: '20261226_143247_add_webhooks',
  },
  {
    up: migration_20261227_205924_add_trending_mode.up,
    down: migration_20261227_205924_add_trending_mode.down,
    name: '20261227_205924_add_trending_mode',
  },
  {
    up: migration_20261227_232158_add_top_bar_switch.up,
    down: migration_20261227_232158_add_top_bar_switch.down,
    name: '20261227_232158_add_top_bar_switch',
  },
  {
    up: migration_20261228_134148_add_breaking_news_media.up,
    down: migration_20261228_134148_add_breaking_news_media.down,
    name: '20261228_134148_add_breaking_news_media',
  },
  {
    up: migration_20261229_130914_add_ads.up,
    down: migration_20261229_130914_add_ads.down,
    name: '20261229_130914_add_ads',
  },
  {
    up: migration_20261230_100147_add_authors_can_publish.up,
    down: migration_20261230_100147_add_authors_can_publish.down,
    name: '20261230_100147_add_authors_can_publish',
  },
  {
    up: migration_20261231_113448_add_news_brief.up,
    down: migration_20261231_113448_add_news_brief.down,
    name: '20261231_113448_add_news_brief',
  },
  {
    up: migration_20261231_231427_add_stories.up,
    down: migration_20261231_231427_add_stories.down,
    name: '20261231_231427_add_stories',
  },
  {
    up: migration_20261231_234349_home_top_three_columns.up,
    down: migration_20261231_234349_home_top_three_columns.down,
    name: '20261231_234349_home_top_three_columns',
  },
  {
    up: migration_20270102_102151_homepage_section_visible.up,
    down: migration_20270102_102151_homepage_section_visible.down,
    name: '20270102_102151_homepage_section_visible',
  },
  {
    up: migration_20270102_110318_homepage_open_story_designs.up,
    down: migration_20270102_110318_homepage_open_story_designs.down,
    name: '20270102_110318_homepage_open_story_designs',
  },
  {
    up: migration_20270102_112214_homepage_section_title.up,
    down: migration_20270102_112214_homepage_section_title.down,
    name: '20270102_112214_homepage_section_title'
  },
];
