<?php
/**
 * Plugin Name: ChromaShift
 * Description: Opt-in multi-palette appearance controls for WordPress.
 * Version: 0.1.0
 * License: MIT
 */
if (!defined('ABSPATH')) exit;
add_action('wp_enqueue_scripts', function () {
    $url = plugin_dir_url(__FILE__) . 'assets/';
    wp_enqueue_style('chromashift-palettes', $url . 'palettes.css', [], '0.1.0');
    wp_enqueue_style('chromashift-components', $url . 'components.css', ['chromashift-palettes'], '0.1.0');
    // Enable the provisional Astra adapter only after auditing a staging copy.
    if (get_template() === 'astra' && apply_filters('chromashift_enable_astra_adapter', false)) {
        wp_enqueue_style('chromashift-astra', $url . 'astra.css', ['chromashift-components'], '0.1.0');
    }
    wp_enqueue_script('chromashift-engine', $url . 'engine.js', [], '0.1.0', false);
    wp_enqueue_script('chromashift-selector', $url . 'selector.js', ['chromashift-engine'], '0.1.0', true);
});
add_shortcode('chromashift_selector', function () {
    return '<div data-cs-selector></div>';
});
