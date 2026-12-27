#!/usr/bin/env ruby
# One-shot: adds the watchOS WidgetKit extension `WatchWidgets` (watch face complications)
# and embeds it in WatchApp. Run from the repo root: ruby scripts/add-watch-widgets-target.rb
require 'xcodeproj'

PROJECT = File.expand_path('../ios/App/App.xcodeproj', __dir__)
project = Xcodeproj::Project.open(PROJECT)
abort 'WatchWidgets target already exists; nothing to do.' if project.targets.any? { |t| t.name == 'WatchWidgets' }
watch = project.targets.find { |t| t.name == 'WatchApp' } or abort 'WatchApp target not found'
wcfg = ->(name) { watch.build_configurations.find { |c| c.name == name }.build_settings }

ext = project.new_target(:app_extension, 'WatchWidgets', :watchos, '10.0', nil, :swift)
ext.frameworks_build_phase.files.dup.each do |bf| # drop the pinned Foundation.framework, as for WatchApp
  ref = bf.file_ref
  bf.remove_from_project
  ref&.remove_from_project
end
fw = project.main_group.children.find { |g| g.display_name == 'Frameworks' }
fw.recursive_children.select { |g| g.is_a?(Xcodeproj::Project::Object::PBXGroup) && g.children.empty? }.each(&:remove_from_project) if fw
fw.remove_from_project if fw && fw.children.empty?

ext.build_configurations.each do |config|
  w = wcfg.(config.name)
  s = config.build_settings
  s.merge!(
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{w['PRODUCT_BUNDLE_IDENTIFIER']}.widgets",
    'INFOPLIST_FILE' => 'WatchWidgets/Info.plist',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'INFOPLIST_KEY_CFBundleDisplayName' => 'Aircraft Timer',
    'SDKROOT' => 'watchos',
    'WATCHOS_DEPLOYMENT_TARGET' => '10.0',
    'TARGETED_DEVICE_FAMILY' => '4',
    'SKIP_INSTALL' => 'YES',
    'APPLICATION_EXTENSION_API_ONLY' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks'],
    'SWIFT_VERSION' => w['SWIFT_VERSION'],
    'MARKETING_VERSION' => w['MARKETING_VERSION'],
    'CURRENT_PROJECT_VERSION' => w['CURRENT_PROJECT_VERSION'],
    'DEVELOPMENT_TEAM' => '46H3247PAS',
    'CODE_SIGN_STYLE' => 'Automatic',
    'SWIFT_EMIT_LOC_STRINGS' => 'YES',
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS' => config.name == 'Release' ? '' : 'DEBUG',
  )
end
project.root_object.attributes['TargetAttributes'][ext.uuid] = { 'CreatedOnToolsVersion' => '27.2', 'ProvisioningStyle' => 'Automatic' }

group = project.main_group.new_group('WatchWidgets', 'WatchWidgets')
ext.source_build_phase.add_file_reference(group.new_reference('Widgets.swift'))
ext.resources_build_phase.add_file_reference(group.new_reference('Assets.xcassets'))
group.new_reference('Info.plist')

watch.add_dependency(ext)
embed = project.new(Xcodeproj::Project::Object::PBXCopyFilesBuildPhase)
embed.name = 'Embed Foundation Extensions'
embed.dst_subfolder_spec = '13'
embed.dst_path = ''
embed.build_action_mask = '2147483647'
embed.run_only_for_deployment_postprocessing = '0'
embed.add_file_reference(ext.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
watch.build_phases << embed

project.save
puts "Added WatchWidgets target (#{ext.uuid}), embedded in WatchApp."
